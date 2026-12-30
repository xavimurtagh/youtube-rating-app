import { useEffect, useRef, useState } from 'react';

/** Long enough to finish typing a name before the card is drawn again. */
const PAUSE = 450;

/**
 * A link to send and the picture that goes with it, over the room: the phone's
 * own share sheet where there is one, copying and saving elsewhere. `draw`
 * returns the canvas and is called again when the name changes; `message` goes
 * with the link in the share sheet.
 */
export default function SendCard({ title, children, small, name, onName, draw, alt, file, link, message, send, sendCard, saveCard, close, onSend, onClose }) {
  const dialog = useRef(null);
  const heading = useRef(null);
  const field = useRef(null);
  const [image, setImage] = useState(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(null); // true, or false when the browser refuses

  useEffect(() => {
    dialog.current.showModal();
    heading.current.focus({ preventScroll: true }); // Not the name, which would bring a phone's keyboard up.
  }, []);

  useEffect(() => {
    let src = null;
    let gone = false;
    const paint = () => {
      try {
        draw().toBlob(
          (blob) => {
            if (gone) return;
            if (!blob) return setFailed(true);
            src = URL.createObjectURL(blob);
            setImage({ src, file: new File([blob], file, { type: 'image/jpeg' }) });
          },
          'image/jpeg',
          0.92
        );
      } catch (error) {
        console.error('Card:', error);
        setFailed(true);
      }
    };
    const timer = setTimeout(paint, image ? PAUSE : 0);
    return () => {
      gone = true;
      clearTimeout(timer);
      if (src) setTimeout(() => URL.revokeObjectURL(src), 5000); // Once the next one is up.
    };
    // Drawn as things are now, and again when it's signed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  const canSend = typeof navigator.share === 'function';
  const canShare = !!(image && navigator.canShare && navigator.canShare({ files: [image.file] }));

  const sendLink = async () => {
    onSend();
    if (canSend) {
      try {
        await navigator.share({ ...message, url: link });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return; // They changed their mind.
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
      requestAnimationFrame(() => field.current?.select());
    }
  };
  const share = () => navigator.share({ files: [image.file], title: message.title }).catch(() => {});

  return (
    <dialog ref={dialog} className="postcard" aria-labelledby="postcard-title" onClose={onClose}>
      <div className="postcard__inner">
        <figure className="postcard__card">
          {image ? <img src={image.src} width={1080} height={1920} alt={alt} /> : <p>{failed ? 'The picture didn’t draw. The link still works.' : 'Drawing the picture…'}</p>}
        </figure>
        <div className="postcard__text">
          <h2 id="postcard-title" ref={heading} tabIndex={-1}>
            {title}
          </h2>
          <p>{children}</p>
          <label htmlFor="postcard-name">Who’s it from?</label>
          <input
            id="postcard-name"
            maxLength={24}
            autoComplete="off"
            placeholder="Your first name"
            defaultValue={name}
            onChange={(e) => {
              setCopied(null);
              onName(e.target.value);
            }}
          />
          <button type="button" className="room-btn" onClick={sendLink}>
            {copied ? 'Copied. Paste it anywhere' : canSend ? send : 'Copy the link'}
          </button>
          {copied === false && <input ref={field} readOnly value={link} aria-label="Copy this link" onFocus={(e) => e.target.select()} />}
          {canShare ? (
            <button type="button" className="room-link" onClick={share}>
              {sendCard}
            </button>
          ) : image ? (
            <a className="room-link" href={image.src} download={file}>
              {saveCard}
            </a>
          ) : null}
          <button type="button" className="room-link" onClick={() => dialog.current.close()}>
            {close}
          </button>
          <p className="postcard__small">{small}</p>
        </div>
      </div>
    </dialog>
  );
}
