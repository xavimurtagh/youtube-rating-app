import { SCORES, scoreWord } from '../lib/scores';
import { useScale } from './useScale';

const sized = (size) => (size === 'lg' ? ' rating--lg' : size === 'sm' ? ' rating--sm' : '');

/**
 * The rating control: ten marks like the sprocket holes on a strip of film,
 * rising from one to ten. The larger sizes say what the score you're on means;
 * the small one, for rows, shows only the number. See useScale for how to use it.
 */
export default function RatingStrip({ value, onChange, size = 'md', label = 'Your rating', readOnly = false, once = false }) {
  if (readOnly) {
    return (
      <div className={`rating${sized(size)}`} data-readonly="true">
        <span className="rating__cells" role="img" aria-label={value ? `Rated ${value} out of 10` : 'Not rated'}>
          {SCORES.map((n) => (
            <span key={n} className="rating__cell" style={{ '--n': n }} data-on={value != null && n <= value} />
          ))}
        </span>
        <span className={`rating__value${value ? '' : ' rating__value--empty'}`} aria-hidden="true">
          {value || '–'}
        </span>
      </div>
    );
  }
  return <Strip value={value} onChange={onChange} size={size} label={label} once={once} />;
}

function Strip({ value, onChange, size, label, once }) {
  const { trying, shown, group, scores } = useScale({ value, onChange, label, once });
  return (
    <div className={`rating${sized(size)}`}>
      <div className="rating__cells" {...group}>
        {scores.map((props, i) => (
          <button
            key={i}
            {...props}
            className="rating__cell"
            style={{ '--n': i + 1 }}
            data-on={trying == null && i < shown}
            data-preview={trying != null && i < shown}
          />
        ))}
      </div>
      {size === 'sm' ? (
        <span className={`rating__value${shown ? '' : ' rating__value--empty'}`} aria-hidden="true">
          {shown || '–'}
        </span>
      ) : (
        <p className="rating__say" aria-hidden={shown != null}>
          {shown ? (
            <>
              <span className="rating__value">{shown}</span> <em>{scoreWord(shown)}</em>
            </>
          ) : (
            <em>One is awful, ten is a favourite</em>
          )}
        </p>
      )}
    </div>
  );
}

/** Ten marks, filled to show progress (used for the ratings it takes to start your picks). */
export function Meter({ value, of = 10, label }) {
  return (
    <span className="meter" role="img" aria-label={label || `${value} of ${of}`}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} data-on={i < value} />
      ))}
    </span>
  );
}
