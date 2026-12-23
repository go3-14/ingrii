import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { createBarcodeReader } from '../barcode/scan';
import { lookupBarcode } from '../barcode/lookup';
import { useCamera } from '../camera/useCamera';
import { doubtsIn } from '../nutrition/doubts';
import { findNutrition } from '../nutrition/parse';
import { NUTRIENTS } from '../nutrition/types';
import { fileToCanvas, guideInVideo, toCanvas, toGrey, toPreview, type Rect } from '../ocr/image';
import { problemIn, type PhotoProblem } from '../ocr/photo';
import { recognise, warmUpOcr } from '../ocr/recognise';
import { blankScan, useApp } from '../state/context';
import { SAMPLES } from '../state/samples';
import { useScans } from '../state/useScans';
import { ScanList } from '../ui/ScanList';
import { BoltIcon, ImageIcon } from '../ui/icons';

type Mode = 'label' | 'nutrition' | 'barcode';
/** Sent by the check screen when it wants one more photo for the reading it already has. */
export interface ScanState {
  add?: 'label' | 'nutrition';
}
interface Busy {
  text: string;
}

/** A photo that may not read well, kept until the person decides. In memory only. */
interface Doubtful {
  canvas: HTMLCanvasElement;
  preview: string;
  problem: PhotoProblem;
}

/** On a phone the buttons would otherwise start below the screen. */
const showWhole = (card: HTMLElement | null) => card?.scrollIntoView({ block: 'center' });

const PROBLEM: Record<PhotoProblem, { title: string; tip: string }> = {
  blurry: {
    title: 'This photo looks blurry',
    tip: 'Some words or numbers may be read wrong. Hold still, and move back a little if the print will not go sharp.',
  },
  glare: {
    title: 'Light is hiding part of this photo',
    tip: 'Anything under the bright patch cannot be read. Tilt the pack, or turn away from the light.',
  },
};

// Must match the .guide CSS (percentages of the preview box).
const GUIDE: Record<Mode, Rect> = {
  label: { x: 0.05, y: 0.06, w: 0.9, h: 0.74 },
  nutrition: { x: 0.05, y: 0.06, w: 0.9, h: 0.74 },
  barcode: { x: 0.08, y: 0.22, w: 0.84, h: 0.4 },
};

const CAMERA_MESSAGE = {
  starting: 'Starting camera…',
  denied: "Camera access is off. Allow it in your browser's site settings, or pick a photo.",
  unavailable: 'No camera available here (browsers only allow it on https or localhost). Pick a photo instead.',
} as const;

const HINT: Record<Mode, string> = {
  label: 'Fill the frame with the ingredient list',
  nutrition: 'Fill the frame with the nutrition table',
  barcode: 'Point at the barcode',
};

export function ScanPage() {
  const navigate = useNavigate();
  const add = (useLocation().state as ScanState | null)?.add;
  const { draft, setDraft, setScan } = useApp();
  const { scans } = useScans();
  const cam = useCamera();
  const [mode, setMode] = useState<Mode>(add ?? 'label');
  const [busy, setBusy] = useState<Busy | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [doubtful, setDoubtful] = useState<Doubtful | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const rejectedCode = useRef<string | null>(null);

  // Start the OCR engine early so the first scan is quick and its files get cached for offline use.
  useEffect(() => {
    const id = setTimeout(() => void warmUpOcr().catch(() => undefined), 1500);
    return () => clearTimeout(id);
  }, []);

  /** Asks first when the photo is likely to read badly. */
  async function checkThenRead(canvas: HTMLCanvasElement) {
    const problem = problemIn(toGrey(canvas));
    setDoubtful(problem && { canvas, preview: toPreview(canvas, 700), problem });
    setMessage(null);
    if (!problem) await readLabel(canvas);
  }

  async function readLabel(canvas: HTMLCanvasElement) {
    setDoubtful(null);
    setMessage(null);
    setBusy({ text: 'Getting ready…' });
    try {
      const read = await recognise(canvas, mode === 'nutrition' ? 'nutrition' : 'label', () =>
        setBusy({ text: 'Reading label…' }),
      );
      const text = read.text.trim();
      if (!text) {
        setMessage('No text found. Move closer, add light and hold steady.');
        return;
      }
      const base = add && draft ? draft : blankScan('label');
      const found = findNutrition(read.text);
      const nutrition = NUTRIENTS.some((n) => found.reading.values[n] !== null) ? found.reading : null;
      // An ingredients photo does not replace a table that is already there.
      const useTable = nutrition !== null && (mode === 'nutrition' || !base.nutrition);
      if (mode === 'nutrition' && !nutrition) {
        setMessage('No nutrition values could be read. Move closer, or type them in.');
        return;
      }
      setDraft({
        ...base,
        // A photo of the ingredients often has the table in it too.
        ...(mode === 'nutrition' ? {} : { text }),
        ...(useTable ? { nutrition, doubts: doubtsIn(found, read) } : {}),
        photos: [...base.photos, toPreview(canvas)],
      });
      navigate('/check');
    } catch {
      setMessage('Could not read the label on this device. Try again, or type it in.');
    } finally {
      setBusy(null);
    }
  }

  async function handleBarcode(code: string) {
    setMessage(null);
    setBusy({ text: 'Looking up product…' });
    try {
      const product = await lookupBarcode(code);
      if (!product) {
        rejectedCode.current = code;
        setMessage(`Barcode ${code} is not in Open Food Facts. Try the ingredient list instead.`);
      } else if (!product.ingredientsText && !product.nutrition) {
        rejectedCode.current = code;
        setMessage(`${product.name ?? code} has no label details on Open Food Facts. Try the ingredient list instead.`);
      } else {
        setDraft({
          ...blankScan('barcode'),
          title: product.name ?? `Barcode ${code}`,
          text: product.ingredientsText ?? '',
          nutrition: product.nutrition,
          pack: product.pack,
        });
        navigate('/check');
      }
    } catch {
      rejectedCode.current = code;
      setMessage("Couldn't reach Open Food Facts. Check your connection, or scan the ingredient list.");
    } finally {
      setBusy(null);
    }
  }
  const barcodeHandler = useRef(handleBarcode);
  useEffect(() => {
    barcodeHandler.current = handleBarcode;
  });

  // Barcode mode: look at the camera feed a few times a second until a product barcode shows up.
  const { videoRef, status } = cam;
  useEffect(() => {
    if (mode !== 'barcode' || status !== 'ready' || busy) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const canvas = document.createElement('canvas');
    void (async () => {
      const read = await createBarcodeReader();
      const tick = async () => {
        if (stopped) return;
        const video = videoRef.current;
        if (video?.videoWidth) {
          const scale = Math.min(1, 1280 / video.videoWidth);
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          canvas.getContext('2d', { willReadFrequently: true })?.drawImage(video, 0, 0, canvas.width, canvas.height);
          const code = await read(canvas);
          if (code && code !== rejectedCode.current && !stopped) {
            stopped = true;
            await barcodeHandler.current(code);
            return;
          }
        }
        timer = setTimeout(tick, 300);
      };
      void tick();
    })();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [mode, status, busy, videoRef]);

  async function capture() {
    const video = videoRef.current;
    const box = boxRef.current;
    if (!video?.videoWidth || !box) return;
    const crop = guideInVideo(
      { w: video.videoWidth, h: video.videoHeight },
      { w: box.clientWidth, h: box.clientHeight },
      GUIDE[mode],
    );
    await checkThenRead(toCanvas(video, video.videoWidth, video.videoHeight, crop));
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void readFile(file);
  }
  async function readFile(file: File) {
    try {
      if (mode !== 'barcode') {
        await checkThenRead(await fileToCanvas(file));
      } else {
        const code = await (await createBarcodeReader())(await fileToCanvas(file));
        if (code) await handleBarcode(code);
        else setMessage('No barcode found in that photo.');
      }
    } catch {
      setMessage('Could not open that image.');
    }
  }

  function switchMode(next: Mode) {
    rejectedCode.current = null;
    setDoubtful(null);
    setMessage(null);
    setMode(next);
  }

  function typeIn() {
    if (!add) setDraft(null);
    navigate('/check');
  }

  const ready = cam.status === 'ready';
  const hint = busy ? busy.text : (message ?? (cam.status === 'ready' ? HINT[mode] : CAMERA_MESSAGE[cam.status]));

  const modes: [Mode, string][] = [
    ['label', 'Ingredients'],
    ['nutrition', 'Nutrition'],
    ['barcode', 'Barcode'],
  ];
  return (
    <div
      className="page wide"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (file && !busy) void readFile(file);
      }}
    >
      <h1 className="title">What’s in your food?</h1>
      <div className="cols scan-cols">
        <section className="stack" aria-label="Camera">
          <div className="cam" ref={boxRef}>
            <video
              ref={cam.videoRef}
              muted
              playsInline
              aria-label="Camera preview"
              style={{ visibility: ready ? 'visible' : 'hidden' }}
            />
            {ready && (
              <div className={`guide ${mode}`} aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </div>
            )}
            {cam.torchSupported && (
              <button
                className="iconbtn glass torch"
                onClick={() => void cam.toggleTorch()}
                aria-pressed={cam.torchOn}
                aria-label="Torch"
              >
                <BoltIcon size={20} />
              </button>
            )}
            <div className="hint-box" role="status" aria-live="polite">
              <span className={message && !busy ? 'alert' : undefined}>{hint}</span>
              {busy && <div className="bar" aria-hidden="true" />}
            </div>
          </div>
          <div className="seg" role="group" aria-label="What to scan">
            {modes.map(([m, name]) => (
              <button key={m} aria-pressed={mode === m} onClick={() => switchMode(m)}>
                {name}
              </button>
            ))}
          </div>
          {doubtful && (
            <div className="card doubtful" role="alert" ref={showWhole}>
              <img src={doubtful.preview} alt="Your photo" />
              <h2>{PROBLEM[doubtful.problem].title}</h2>
              <p>
                {PROBLEM[doubtful.problem].tip}
                {doubtful.problem === 'glare' && cam.torchOn && ' The torch is on, so try turning it off.'}
              </p>
              <div className="btnrow">
                <button className="btn ghost" onClick={() => void readLabel(doubtful.canvas)}>
                  Use it anyway
                </button>
                <button className="btn" onClick={() => setDoubtful(null)}>
                  Try another photo
                </button>
              </div>
            </div>
          )}
          {!doubtful && mode !== 'barcode' && ready && (
            <button className="btn" onClick={() => void capture()} disabled={busy !== null}>
              {mode === 'nutrition' ? 'Read the nutrition table' : 'Read the ingredients'}
            </button>
          )}
        </section>
        <section className="stack other-ways" aria-label="Other ways">
          <button className="btn ghost" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
            <ImageIcon size={20} /> Choose a photo
          </button>
          <button className="btn ghost" onClick={typeIn} disabled={busy !== null}>
            {add ? 'Back to the reading' : 'Type or paste a label'}
          </button>
          <p className="note drop-tip">You can also drop a photo anywhere on this page.</p>
          {!add && scans && scans.length > 0 && (
            <>
              <h2 className="h2">Recent scans</h2>
              <ScanList scans={scans.slice(0, 3)} />
            </>
          )}
          {!add && (
            <button
              className="textbtn"
              onClick={() => {
                setScan(SAMPLES[0]);
                navigate('/results/ingredients');
              }}
            >
              Try it with a made-up pack
            </button>
          )}
          {!add && (
            <Link className="row slim" to="/abroad">
              <span className="grow">
                <span className="name">What we eat vs abroad</span>
                <span className="sub">See how familiar snacks differ. No pack needed.</span>
              </span>
            </Link>
          )}
          <p className="note">Photos stay on this device and are never saved. English labels only for now.</p>
        </section>
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
    </div>
  );
}
