import { useEffect, useRef, useState } from 'react';
import { drawPostcard } from './room/postcard';
import { roomTitle } from '../lib/room';
import { writeSent } from '../lib/roomKeep';
import { packVisit, visitRatings } from '../lib/visit';
import { spelled } from '../lib/format';

/** Long enough to finish typing a name before the postcard is drawn again. */
const PAUSE = 450;

/**
 * Having someone round: a link to the room, where a friend can rate the same
 * videos and see how alike their taste is, and the postcard to go with it. The
 * phone's own share sheet where there is one; copying and saving elsewhere.
 */
export default function RoomCard({ stage, room, sleeves, rated, onName, onClose }) {
  const dialog = useRef(null);
  const heading = useRef(null);
  const field = useRef(null);
  const [image, setImage] = useState(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(null); // true, or false when the browser refuses

  const ratings = visitRatings(sleeves, rated);
  const packed = packVisit({ room, ratings });
  const link = `${window.location.origin}/visit#${packed}`;

  useEffect(() => {
    dialog.current.showModal();
    heading.current.focus({ preventScroll: true }); // Not the name, which would bring a phone's keyboard up.
  }, []);

  useEffect(() => {
    let src = null;
    let gone = false;
    const draw = () => {
      try {
        drawPostcard({ stage, room, sleeves, address: window.location.host }).toBlob(
          (blob) => {
            if (gone) return;
            if (!blob) return setFailed(true);
            src = URL.createObjectURL(blob);
            setImage({ src, file: new File([blob], 'my-room.jpg', { type: 'image/jpeg' }) });
          },
          'image/jpeg',
          0.92
        );
      } catch (error) {
        console.error('Postcard:', error);
        setFailed(true);
      }
    };
    const timer = setTimeout(draw, image ? PAUSE : 0);
    return () => {
      gone = true;
      clearTimeout(timer);
      if (src) setTimeout(() => URL.revokeObjectURL(src), 5000); // Once the next one is up.
    };
    // Drawn as the room is now, and again when it's signed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.name]);

  const canSend = typeof navigator.share === 'function';
  const canShare = !!(image && navigator.canShare && navigator.canShare({ files: [image.file] }));

  const send = async () => {
    writeSent(packed);
    if (canSend) {
      try {
        await navigator.share({ title: roomTitle(room.name), text: 'How similar is our taste?', url: link });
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
  const share = () => navigator.share({ files: [image.file], title: roomTitle(room.name) }).catch(() => {});

  return (
    <dialog ref={dialog} className="postcard" aria-labelledby="postcard-title" onClose={onClose}>
      <div className="postcard__inner">
        <figure className="postcard__card">
          {image ? (
            <img src={image.src} width={1080} height={1920} alt={`${roomTitle(room.name)}, with five favourites: ${sleeves.map((s) => `${s.title}, ${s.score}`).join('; ')}`} />
          ) : (
            <p>{failed ? 'The postcard didn’t draw. The link still works.' : 'Drawing your postcard…'}</p>
          )}
        </figure>
        <div className="postcard__text">
          <h2 id="postcard-title" ref={heading} tabIndex={-1}>Have a friend round</h2>
          <p>They look round your room, rate the same videos, and find out how similar your taste is. No account needed.</p>
          <label htmlFor="postcard-name">Who’s it from?</label>
          <input
            id="postcard-name"
            maxLength={24}
            autoComplete="off"
            placeholder="Your first name"
            defaultValue={room.name}
            onChange={(e) => {
              setCopied(null);
              onName(e.target.value);
            }}
          />
          <button type="button" className="room-btn" onClick={send}>
            {copied ? 'Copied. Paste it anywhere' : canSend ? 'Send the link' : 'Copy the link'}
          </button>
          {copied === false && <input ref={field} readOnly value={link} aria-label="Copy this link" onFocus={(e) => e.target.select()} />}
          {canShare ? (
            <button type="button" className="room-link" onClick={share}>
              Send the postcard
            </button>
          ) : image ? (
            <a className="room-link" href={image.src} download="my-room.jpg">
              Save the postcard
            </a>
          ) : null}
          <button type="button" className="room-link" onClick={() => dialog.current.close()}>
            Back to the room
          </button>
          <p className="postcard__small">
            The link itself holds your room{room.name ? ', your name' : ''} and {spelled(ratings.length)} of your ratings. Anyone who has it can see them. We
            don’t keep a copy.
          </p>
        </div>
      </div>
    </dialog>
  );
}
