import { useEffect, useRef, useState } from 'react';
import { fileName, type ShareInput } from '../share/card';
import { drawShareImage } from '../share/draw';

/** Shows the picture before it goes anywhere, then shares or downloads it. */
export function ShareDialog({ input, onClose }: { input: ShareInput; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // The picture of the result that was open when the dialog opened.
  const [card] = useState(input);
  const [picture, setPicture] = useState<{ file: File; url: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
  }, []);
  useEffect(() => {
    let url: string | null = null;
    let closed = false;
    drawShareImage(card).then(
      (blob) => {
        if (closed) return;
        url = URL.createObjectURL(blob);
        setPicture({ file: new File([blob], fileName(card.name), { type: 'image/png' }), url });
      },
      () => setMessage('Could not make the picture in this browser.'),
    );
    return () => {
      closed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [card]);

  const canShare = Boolean(picture && navigator.canShare?.({ files: [picture.file] }));
  async function share() {
    if (!picture) return;
    try {
      await navigator.share({ files: [picture.file] });
      onClose();
    } catch (e) {
      // AbortError: the person closed the share sheet.
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        setMessage('Sharing did not work here. Download the picture instead.');
      }
    }
  }

  return (
    <dialog ref={dialog} className="sharebox" aria-label="Share this result" onClose={onClose}>
      <h2 className="h2">Share this picture</h2>
      <p className="note">It shows what the label says. Nothing from your profile is on it.</p>
      <div className="sharepic">
        {picture ? (
          <img src={picture.url} alt={`Picture of the result for ${card.name ?? 'a food label'}`} />
        ) : (
          !message && <p className="note">Making the picture…</p>
        )}
      </div>
      {message && (
        <p className="note" role="alert">
          {message}
        </p>
      )}
      <div className="sharebtns">
        {canShare && (
          <button className="btn" onClick={() => void share()}>
            Share
          </button>
        )}
        {picture && (
          <a className={canShare ? 'btn ghost' : 'btn'} href={picture.url} download={picture.file.name}>
            Download
          </a>
        )}
        <button className="btn ghost" onClick={() => dialog.current?.close()}>
          Close
        </button>
      </div>
    </dialog>
  );
}
