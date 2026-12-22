import { useEffect, useRef, useState } from 'react';
import { useLibrary } from '../contexts/LibraryContext';
import RatingStrip from './RatingStrip';
import { withArticle } from '../lib/format';

/**
 * Under a suggestion: "Seen it" asks for a score on the spot (Skip if you'd
 * rather not), and "Not for me" takes it away for good.
 */
export default function PickActions({ video, onRate, onAnswer }) {
  const lib = useLibrary();
  const [asking, setAsking] = useState(false);
  const ref = useRef(null);
  const score = lib.ratingOf(video.id);
  const name = video.title || 'this video';

  // The button that was pressed is gone, so keyboard users land on the scale.
  useEffect(() => {
    if (asking) ref.current?.querySelector('[role="radio"]')?.focus();
  }, [asking]);

  if (score != null) return <p className="pick-actions note">You gave it {withArticle(score)}.</p>;

  if (asking) {
    return (
      <div className="pick-actions pick-actions--asking" ref={ref}>
        <RatingStrip value={null} onChange={(n) => onRate(video, n)} size="sm" label={`Rate ${name}`} once />
        <button type="button" className="textbtn" onClick={() => onAnswer(video, 'seen')}>
          Skip
        </button>
      </div>
    );
  }

  return (
    <div className="pick-actions">
      <button type="button" className="textbtn" aria-label={`Seen it: ${name}`} onClick={() => setAsking(true)}>
        Seen it
      </button>
      <button type="button" className="textbtn" aria-label={`Not for me: ${name}`} onClick={() => onAnswer(video, 'no')}>
        Not for me
      </button>
    </div>
  );
}
