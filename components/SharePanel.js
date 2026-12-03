import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { useToast } from './Toast';
import { drawStoryCard } from './StoryCard';

/**
 * Share something from the poll: a story card to post (drawn on the spot in
 * the reader's theme) and a link. On phones "Share the card" opens the share
 * sheet with the image attached, ready for Instagram or TikTok; elsewhere the
 * card downloads. Opens in place, never over the page.
 */
export default function SharePanel({ heading, note, url, shareText, card, fileName, onClose }) {
  const toast = useToast();
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'dark' ? 'dark' : 'light';
  const [image, setImage] = useState(null);
  const [failed, setFailed] = useState(false);
  const cardKey = JSON.stringify(card);

  useEffect(() => {
    let src = null;
    let gone = false;
    setImage(null);
    setFailed(false);
    drawStoryCard({ ...JSON.parse(cardKey), theme })
      .then((blob) => {
        if (gone) return;
        src = URL.createObjectURL(blob);
        setImage({ blob, src });
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      if (src) URL.revokeObjectURL(src);
    };
  }, [cardKey, theme]);

  const file = image && typeof File !== 'undefined' ? new File([image.blob], fileName, { type: 'image/png' }) : null;
  const canShareFile = !!(file && typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] }));

  const shareCard = async () => {
    try {
      await navigator.share({ files: [file], title: heading, text: `${shareText} ${url}` });
    } catch {
      // Cancelled: nothing to say.
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied.');
    } catch {
      toast(`Copy this link: ${url}`);
    }
  };

  const shareLink = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: heading, text: shareText, url });
    } catch {
      // Cancelled.
    }
  };

  return (
    <section className="share-panel" aria-label={heading}>
      <figure className="share-panel__card">
        {image ? (
          <img src={image.src} alt={`A story card: ${heading}`} />
        ) : (
          <span className="share-panel__drawing">{failed ? 'The card didn’t draw. The link still works.' : 'Drawing your card…'}</span>
        )}
      </figure>
      <div className="share-panel__text">
        <p className="h3">{heading}</p>
        {note && <p className="note">{note}</p>}
        <div className="share-panel__actions">
          {canShareFile ? (
            <button type="button" className="btn" onClick={shareCard}>
              Share the card
            </button>
          ) : image ? (
            <a className="btn" href={image.src} download={fileName}>
              Save the card
            </a>
          ) : null}
          <button type="button" className="btn btn--ghost" onClick={shareLink}>
            Share the link
          </button>
        </div>
        <p className="share-panel__url">
          <span className="meta">{url.replace(/^https?:\/\//, '')}</span>
          <button type="button" className="textbtn" onClick={copy}>
            Copy
          </button>
        </p>
        <button type="button" className="textbtn share-panel__close" onClick={onClose}>
          Close <span aria-hidden="true">×</span>
        </button>
      </div>
    </section>
  );
}
