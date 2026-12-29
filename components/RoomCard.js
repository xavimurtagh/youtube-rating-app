import { useEffect, useRef, useState } from 'react';
import { drawPostcard } from './room/postcard';
import { roomTitle } from '../lib/room';

/** The postcard, ready to send: the share sheet with the picture attached on a phone, a download elsewhere. */
export default function RoomCard({ stage, room, sleeves, onClose }) {
  const dialog = useRef(null);
  const [image, setImage] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    dialog.current.showModal();
    let src = null;
    let gone = false;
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
    return () => {
      gone = true;
      if (src) URL.revokeObjectURL(src);
    };
    // Drawn once, as the room is now.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canShare = !!(image && navigator.canShare && navigator.canShare({ files: [image.file] }));
  const share = async () => {
    try {
      await navigator.share({ files: [image.file], title: roomTitle(room.name) });
    } catch {
      // Cancelled: nothing to say.
    }
  };

  return (
    <dialog ref={dialog} className="postcard" aria-labelledby="postcard-title" onClose={onClose}>
      <div className="postcard__inner">
        <figure className="postcard__card">
          {image ? (
            <img src={image.src} width={1080} height={1920} alt={`${roomTitle(room.name)}, with five favourites: ${sleeves.map((s) => `${s.title}, ${s.score}`).join('; ')}`} />
          ) : (
            <p>{failed ? 'The postcard didn’t draw. Try again in a moment.' : 'Drawing your postcard…'}</p>
          )}
        </figure>
        <div className="postcard__text">
          <h2 id="postcard-title">One to send</h2>
          <p>Your room, and the five on the wall.</p>
          {canShare ? (
            <button type="button" className="room-btn" onClick={share}>
              Share it
            </button>
          ) : image ? (
            <a className="room-btn" href={image.src} download="my-room.jpg">
              Save the picture
            </a>
          ) : null}
          <button type="button" className="room-link" onClick={() => dialog.current.close()}>
            Back to the room
          </button>
        </div>
      </div>
    </dialog>
  );
}
