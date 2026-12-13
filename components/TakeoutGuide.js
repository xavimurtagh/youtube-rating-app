/**
 * How to get only your watch history out of Google Takeout, step by step,
 * each with a small drawing of what to look for. The drawings are sketches of
 * the shape of Takeout's page, not copies of it, so they stay right when Google
 * changes its colours. To use real screenshots instead, put them in
 * public/takeout/ (step-1.png …) and set `shot` on the step.
 */

export const TAKEOUT_LINK = 'https://takeout.google.com/settings/takeout/custom/youtube';

function Sketch({ children, label }) {
  return (
    <svg className="takeout__sketch" viewBox="0 0 240 150" role="img" aria-label={label}>
      <rect x="0.5" y="0.5" width="239" height="149" rx="6" className="takeout__page" />
      {children}
    </svg>
  );
}

const line = (x, y, w, cls = 'takeout__line') => <rect x={x} y={y} width={w} height="6" rx="3" className={cls} />;

const STEPS = [
  {
    title: 'Open Takeout, with only YouTube chosen',
    body: (
      <>
        This{' '}
        <a className="link" href={TAKEOUT_LINK} target="_blank" rel="noopener noreferrer">
          link to Google Takeout
        </a>{' '}
        opens with just YouTube ticked. Sign in with the account you watch on.
      </>
    ),
    sketch: (
      <Sketch label="Takeout, with one row ticked: YouTube and YouTube Music">
        {line(16, 18, 90)}
        {line(16, 44, 208, 'takeout__line takeout__line--faint')}
        <rect x="16" y="64" width="208" height="34" rx="4" className="takeout__box" />
        <rect x="200" y="74" width="14" height="14" rx="2" className="takeout__tick" />
        <path d="M203 81l3 3 6-7" className="takeout__check" />
        {line(28, 78, 110)}
        {line(16, 112, 208, 'takeout__line takeout__line--faint')}
        {line(16, 128, 160, 'takeout__line takeout__line--faint')}
      </Sketch>
    ),
  },
  {
    title: 'Choose only your history',
    body: (
      <>
        Press <em>All YouTube data included</em>, then <em>Deselect all</em>, then tick <em>history</em> and press OK.
        Your videos aren’t included, so the file stays small.
      </>
    ),
    sketch: (
      <Sketch label="The list of YouTube data, everything unticked except history">
        {line(16, 16, 120)}
        <text x="16" y="44" className="takeout__word">Deselect all</text>
        {['channel', 'comments', 'history', 'playlists', 'videos'].map((name, i) => {
          const y = 56 + i * 17;
          const on = name === 'history';
          return (
            <g key={name}>
              <rect x="16" y={y} width="11" height="11" rx="2" className={on ? 'takeout__tick' : 'takeout__empty'} />
              {on && <path d={`M18.5 ${y + 5.5}l2.5 2.5 4.5-5.5`} className="takeout__check" />}
              <text x="34" y={y + 9.5} className={on ? 'takeout__word takeout__word--on' : 'takeout__word takeout__word--off'}>
                {name}
              </text>
            </g>
          );
        })}
        <rect x="178" y="124" width="46" height="18" rx="9" className="takeout__button" />
        <text x="201" y="136.5" textAnchor="middle" className="takeout__word takeout__word--button">OK</text>
      </Sketch>
    ),
  },
  {
    title: 'Create the export',
    body: (
      <>
        Press <em>Next step</em>, then <em>Create export</em>, leaving everything else as it is. Google emails you when
        it’s ready, usually within a few minutes.
      </>
    ),
    sketch: (
      <Sketch label="The last step, with the Create export button">
        {line(16, 18, 100)}
        {line(16, 40, 180, 'takeout__line takeout__line--faint')}
        {line(16, 56, 150, 'takeout__line takeout__line--faint')}
        {line(16, 72, 170, 'takeout__line takeout__line--faint')}
        <rect x="16" y="106" width="96" height="24" rx="12" className="takeout__button" />
        <text x="64" y="122" textAnchor="middle" className="takeout__word takeout__word--button">Create export</text>
      </Sketch>
    ),
  },
  {
    title: 'Drop the download here',
    body: <>Download the zip from the email and drop it below, as it is. No need to unzip it.</>,
    sketch: (
      <Sketch label="A zip file going into the box below">
        <rect x="88" y="20" width="64" height="78" rx="4" className="takeout__box" />
        <path d="M120 20v78" className="takeout__zip" />
        {line(100, 104, 40, 'takeout__line takeout__line--faint')}
        <path d="M120 112v20m-7-7l7 7 7-7" className="takeout__arrow" />
      </Sketch>
    ),
  },
];

export default function TakeoutGuide() {
  return (
    <ol className="takeout">
      {STEPS.map((step, i) => (
        <li key={step.title} className="takeout__step">
          <figure className="takeout__figure">{step.shot ? <img src={step.shot} alt="" /> : step.sketch}</figure>
          <div className="takeout__text">
            <p className="takeout__no">{String(i + 1).padStart(2, '0')}</p>
            <p className="h3">{step.title}</p>
            <p className="setting__desc">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
