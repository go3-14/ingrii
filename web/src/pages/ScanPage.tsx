import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { createBarcodeReader } from '../barcode/scan';
import { lookupBarcode } from '../barcode/lookup';
import { useCamera } from '../camera/useCamera';
import { fileToCanvas, guideInVideo, toCanvas, type Rect } from '../ocr/image';
import { recognise, warmUpOcr } from '../ocr/recognise';
import { useApp } from '../state/context';
import { BoltIcon, ImageIcon, KeyboardIcon } from '../ui/icons';

type Mode = 'label' | 'barcode';
interface Busy {
  text: string;
  progress?: number;
}

// Must match the .guide CSS (percentages of the preview box).
const GUIDE: Record<Mode, Rect> = {
  label: { x: 0.06, y: 0.22, w: 0.88, h: 0.38 },
  barcode: { x: 0.06, y: 0.3, w: 0.88, h: 0.22 },
};

const CAMERA_MESSAGE = {
  starting: 'Starting camera…',
  denied: "Camera access is off. Allow it in your browser's site settings, or pick a photo.",
  unavailable: 'No camera available here (browsers only allow it on https or localhost). Pick a photo instead.',
} as const;

export function ScanPage() {
  const navigate = useNavigate();
  const { setScan } = useApp();
  const cam = useCamera();
  const [mode, setMode] = useState<Mode>('label');
  const [busy, setBusy] = useState<Busy | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const rejectedCode = useRef<string | null>(null);

  // Start the OCR engine early so the first scan is quick and its files get cached for offline use.
  useEffect(() => {
    const id = setTimeout(() => void warmUpOcr().catch(() => undefined), 1500);
    return () => clearTimeout(id);
  }, []);

  async function readLabel(canvas: HTMLCanvasElement) {
    setMessage(null);
    setBusy({ text: 'Getting ready…', progress: 0 });
    try {
      const text = (
        await recognise(canvas, (p, status) =>
          setBusy({ text: status === 'recognizing text' ? 'Reading label…' : 'Getting ready…', progress: p }),
        )
      ).trim();
      if (!text) {
        setMessage('No text found. Move closer, add light and hold steady.');
        return;
      }
      setScan({ source: 'label', title: 'Label scan', text });
      navigate('/results');
    } catch {
      setMessage('Could not read the label on this device. Try again, or type the code instead.');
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
      } else if (!product.ingredientsText) {
        rejectedCode.current = code;
        setMessage(
          `${product.name ?? code} has no ingredient list on Open Food Facts. Try the ingredient list instead.`,
        );
      } else {
        setScan({ source: 'barcode', title: product.name ?? `Barcode ${code}`, text: product.ingredientsText });
        navigate('/results');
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
      GUIDE.label,
    );
    await readLabel(toCanvas(video, video.videoWidth, video.videoHeight, crop));
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (mode === 'label') {
        await readLabel(await fileToCanvas(file));
      } else {
        const code = await (await createBarcodeReader())(await fileToCanvas(file, false));
        if (code) await handleBarcode(code);
        else setMessage('No barcode found in that photo.');
      }
    } catch {
      setMessage('Could not open that image.');
    }
  }

  function switchMode(next: Mode) {
    rejectedCode.current = null;
    setMessage(null);
    setMode(next);
  }

  const ready = cam.status === 'ready';
  const hint = busy
    ? busy.text
    : (message ??
      (cam.status === 'ready'
        ? mode === 'label'
          ? 'Fill the frame with the ingredient list'
          : 'Point at the barcode'
        : CAMERA_MESSAGE[cam.status]));

  return (
    <div className="scan" ref={boxRef}>
      {!ready && <div className="fallback" />}
      <video
        ref={cam.videoRef}
        muted
        playsInline
        aria-label="Camera preview"
        style={{ visibility: ready ? 'visible' : 'hidden' }}
      />

      <div className="top">
        <span className="wordmark">ingrii</span>
        {cam.torchSupported && (
          <button
            className="iconbtn glass"
            onClick={() => void cam.toggleTorch()}
            aria-pressed={cam.torchOn}
            aria-label="Torch"
          >
            <BoltIcon size={20} />
          </button>
        )}
      </div>

      <div className="modes" role="group" aria-label="What to scan">
        <button aria-pressed={mode === 'label'} onClick={() => switchMode('label')}>
          Ingredients
        </button>
        <button aria-pressed={mode === 'barcode'} onClick={() => switchMode('barcode')}>
          Barcode
        </button>
      </div>

      <div className={`guide ${mode}`} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>

      <div className="hint" role="status" aria-live="polite">
        <span className={message && !busy ? 'alert' : undefined}>{hint}</span>
        {busy?.progress !== undefined && (
          <div
            className="bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(busy.progress * 100)}
            aria-label="Progress"
          >
            <b style={{ width: `${Math.round(busy.progress * 100)}%` }} />
          </div>
        )}
      </div>

      <div className="controls">
        <button
          className="side glass"
          onClick={() => fileRef.current?.click()}
          aria-label="Pick a photo from your gallery"
        >
          <ImageIcon />
        </button>
        {mode === 'label' ? (
          <button
            className="shutter"
            onClick={() => void capture()}
            disabled={!ready || busy !== null}
            aria-label="Read the label"
          />
        ) : (
          <span style={{ width: 80 }} />
        )}
        <button
          className="side glass"
          onClick={() => navigate('/history', { state: { focusSearch: true } })}
          aria-label="Type a code instead"
        >
          <KeyboardIcon />
        </button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void onFile(e)} />
    </div>
  );
}
