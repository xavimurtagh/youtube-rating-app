import { useState } from 'react';
import Link from 'next/link';
import Still from './Still';
import { minutesLabel, durationSeconds } from '../lib/format';

/**
 * After you love a video: a question first, the videos only if you want them.
 * Nothing loads until you ask, so the page stays about what you just watched.
 */
export default function Similar({ videoId }) {
  const [state, setState] = useState('asking');
  const [items, setItems] = useState([]);

  const show = async () => {
    setState('loading');
    try {
      const res = await fetch(`/api/video/${videoId}/similar`, { credentials: 'include' });
      if (!res.ok) throw new Error();
      const body = await res.json();
      setItems(body.items || []);
      setState('shown');
    } catch {
      setState('failed');
    }
  };

  if (state === 'asking' || state === 'loading') {
    return (
      <div className="panel similar">
        <p className="h3">
          You loved it. Want more <em>like it?</em>
        </p>
        <button type="button" className="btn btn--ghost btn--small" onClick={show} disabled={state === 'loading'}>
          {state === 'loading' ? 'Looking…' : 'Show me similar videos'}
        </button>
      </div>
    );
  }

  return (
    <div className="panel similar">
      <p className="h3">
        More <em>like it</em>
      </p>
      {state === 'failed' && <p className="note">That didn’t load. Try again in a moment.</p>}
      {state === 'shown' && items.length === 0 && (
        <p className="note">Nothing yet. As more people rate it, this fills in.</p>
      )}
      {items.length > 0 && (
        <ul className="similar__list">
          {items.map((v) => (
            <li key={v.id}>
              <Link href={`/watch/${v.id}`} className="similar__item">
                <span className="similar__still">
                  <Still id={v.id} title={v.title} size="sm" />
                </span>
                <span className="similar__text">
                  <span className="similar__title">{v.title}</span>
                  <span className="meta">
                    {[v.channel, v.duration ? minutesLabel(durationSeconds(v.duration)) : null].filter(Boolean).join(' · ')}
                  </span>
                  <span className="similar__why">{v.reason}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
