const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** The rating scale in the room: ten keys to press. `value` is the one just pressed. */
export function RoomKeys({ value = null, onRate, label }) {
  return (
    <div className="keys" role="group" aria-label={label}>
      {SCORES.map((n) => (
        <button key={n} type="button" className="keys__key" data-on={value === n || undefined} aria-label={`${n} out of 10`} onClick={() => onRate(n)}>
          {n}
        </button>
      ))}
    </div>
  );
}
