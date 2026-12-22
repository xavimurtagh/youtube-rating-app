/** Running order or tier list: the same two choices wherever a list is made or changed. */
export default function LayoutChoice({ value, onChange }) {
  return (
    <div className="segmented" role="group" aria-label="What kind of list">
      <button type="button" aria-pressed={value !== 'tiers'} onClick={() => onChange('ranked')}>
        A running order
      </button>
      <button type="button" aria-pressed={value === 'tiers'} onClick={() => onChange('tiers')}>
        A tier list, S to D
      </button>
    </div>
  );
}
