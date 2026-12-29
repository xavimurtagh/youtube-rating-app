import { useEffect, useRef } from 'react';
import { PETS, THINGS, VIEWS, WALLS, toggleThing } from '../lib/room';

function Choices({ legend, options, isOn, onPick }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="maker__row">
        {Object.entries(options).map(([key, name]) => (
          <button key={key} type="button" className="maker__chip" aria-pressed={isOn(key)} onClick={() => onPick(key)}>
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Make it yours: the wall, the window, the company and three things. The room changes as you choose. */
export default function RoomMaker({ room, onChange, onClose }) {
  const heading = useRef(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const set = (patch) => onChange({ ...room, ...patch });

  return (
    <aside className="maker" aria-labelledby="maker-title" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <h2 id="maker-title" ref={heading} tabIndex={-1}>
        Make it yours
      </h2>
      <label htmlFor="maker-name">Whose room is it?</label>
      <input
        id="maker-name"
        maxLength={24}
        autoComplete="off"
        placeholder="Your first name"
        defaultValue={room.name}
        onChange={(e) => set({ name: e.target.value })}
      />
      <fieldset>
        <legend>Wall</legend>
        <div className="maker__row maker__swatches">
          {WALLS.map(({ name, hex }) => (
            <button
              key={hex}
              type="button"
              className="maker__swatch"
              style={{ backgroundColor: hex }}
              aria-label={name}
              aria-pressed={room.wall === hex}
              onClick={() => set({ wall: hex })}
            />
          ))}
        </div>
      </fieldset>
      <Choices legend="Out of the window" options={VIEWS} isOn={(k) => room.view === k} onPick={(view) => set({ view })} />
      <Choices legend="Company" options={PETS} isOn={(k) => room.pet === k} onPick={(pet) => set({ pet })} />
      <Choices
        legend="Three things about you"
        options={THINGS}
        isOn={(k) => room.things.includes(k)}
        onPick={(k) => set({ things: toggleThing(room.things, k) })}
      />
      <button type="button" className="room-btn" onClick={onClose}>
        That’s the one
      </button>
    </aside>
  );
}
