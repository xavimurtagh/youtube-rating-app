import { useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import Still from '../../components/Still';
import RatingStrip from '../../components/RatingStrip';
import FiveStudio from '../../components/FiveStudio';
import SocialMeta from '../../components/SocialMeta';
import { SignInPrompt, Loading } from '../../components/Layout';
import { useToast } from '../../components/Toast';
import { useLibrary } from '../../contexts/LibraryContext';
import { BRAND } from '../../lib/brand';
import { FIVE, NOTE_MAX } from '../../lib/five';
import { withArticle } from '../../lib/format';
import { cleanVideoId } from '../../utils/videoUtils';

const SLOTS = Array.from({ length: FIVE }, (_, i) => i);

/** In development only, a render can set the address printed on cards (window.__cardAddress). */
function previewAddress() {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return undefined;
  return typeof window.__cardAddress === 'string' ? window.__cardAddress.slice(0, 40) : undefined;
}

function toBody(five) {
  const pick = (list) => list.map((x) => ({ videoId: x.videoId, note: x.note || null }));
  return { videos: pick(five.videos), creators: pick(five.creators) };
}

/** One column of five numbered places: videos, or creators. */
function Column({ kind, items, onOpen, onMove, onRemove, onNote, onNoteDone, ratingOf, rate }) {
  const isVideos = kind === 'video';
  return (
    <section className="five-col" aria-labelledby={`five-${kind}`}>
      <h2 id={`five-${kind}`} className="h3">
        {isVideos ? 'Five videos' : 'Five creators'}
      </h2>
      <ol className="five-slots">
        {SLOTS.map((i) => {
          const item = items[i];
          if (!item) {
            return (
              <li key={`empty-${i}`} className="five-slot five-slot--empty">
                <span className="five-slot__n" aria-hidden="true">
                  {i + 1}
                </span>
                <button type="button" className="textbtn" onClick={onOpen}>
                  {isVideos ? 'Choose a video' : 'Choose a creator'}
                </button>
              </li>
            );
          }
          const score = isVideos ? ratingOf(item.videoId) : null;
          return (
            <li key={item.videoId} className={`five-slot${isVideos ? '' : ' five-slot--name'}`}>
              <span className="five-slot__n" aria-hidden="true">
                {i + 1}
              </span>
              {isVideos && (
                <Link href={`/watch/${item.videoId}`} className="five-slot__still" tabIndex={-1} aria-hidden="true">
                  <Still id={item.videoId} title={item.title} size="sm" />
                </Link>
              )}
              <div className="five-slot__body">
                {isVideos ? (
                  <Link href={`/watch/${item.videoId}`} className="five-slot__title">
                    {item.title}
                  </Link>
                ) : (
                  <span className="five-slot__title">{item.name}</span>
                )}
                {isVideos && (
                  <span className="meta">
                    {item.channel}
                    {score ? ` · you gave it ${withArticle(score)}` : ''}
                  </span>
                )}
                {isVideos && !score && (
                  <div className="five-slot__rate">
                    <span className="meta">Not rated yet:</span>
                    <RatingStrip value={null} size="sm" label={`Rate ${item.title}`} onChange={(n) => rate(item, n)} />
                  </div>
                )}
                <input
                  className="five-slot__note"
                  value={item.note || ''}
                  maxLength={NOTE_MAX}
                  placeholder="A line of your own (optional)"
                  aria-label={`Your note on ${isVideos ? item.title : item.name}`}
                  onChange={(ev) => onNote(i, ev.target.value)}
                  onBlur={onNoteDone}
                />
              </div>
              <div className="five-slot__moves">
                <button type="button" className="textbtn" onClick={() => onMove(i, -1)} disabled={i === 0} aria-label="Move up">
                  ↑
                </button>
                <button type="button" className="textbtn" onClick={() => onMove(i, 1)} disabled={i === items.length - 1} aria-label="Move down">
                  ↓
                </button>
                <button type="button" className="textbtn" onClick={() => onRemove(i)} aria-label="Take it out">
                  ×
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Where you choose: from what you've rated, or by pasting a link. */
function Picker({ kind, candidates, chosen, onAdd, onClose, busy }) {
  const [link, setLink] = useState('');
  const isVideos = kind === 'video';
  const taken = new Set(chosen);
  const list = (isVideos ? candidates?.videos : candidates?.creators) || [];
  const shown = list.filter((c) => !taken.has(isVideos ? c.videoId : c.videoId) && !(c.key && chosen.includes(c.key)));

  const paste = (ev) => {
    ev.preventDefault();
    const id = cleanVideoId(link);
    if (!id) return;
    onAdd({ videoId: id, title: 'Looking it up…', name: 'Looking it up…', channel: '', pending: true });
    setLink('');
  };

  return (
    <div className="picker" role="region" aria-label={isVideos ? 'Choose a video' : 'Choose a creator'}>
      <div className="picker__head">
        <p className="h3">{isVideos ? 'Choose a video' : 'Choose a creator'}</p>
        <button type="button" className="textbtn" onClick={onClose}>
          Close <span aria-hidden="true">×</span>
        </button>
      </div>
      <form className="picker__paste" onSubmit={paste}>
        <input
          className="field"
          value={link}
          onChange={(ev) => setLink(ev.target.value)}
          placeholder={isVideos ? 'Paste a YouTube link' : 'Paste a link to one of their videos'}
          aria-label={isVideos ? 'A YouTube link' : 'A link to one of their videos'}
        />
        <button type="submit" className="btn btn--small" disabled={busy || !cleanVideoId(link)}>
          Add
        </button>
      </form>
      {list.length === 0 ? (
        <p className="meta">
          {isVideos
            ? 'Nothing rated yet, so paste a link. Rate a few videos and they’ll be here to choose from.'
            : 'Paste a link to one of their videos. Creators you rate will show up here.'}
        </p>
      ) : (
        <>
          <p className="meta">{isVideos ? 'Or one you’ve rated, best first:' : 'Or one whose videos you’ve rated:'}</p>
          <ul className="picker__list">
            {shown.map((c) => (
              <li key={isVideos ? c.videoId : c.key}>
                <button type="button" className="picker__item" disabled={busy} onClick={() => onAdd(c)}>
                  <span className="picker__title">{isVideos ? c.title : c.name}</span>
                  <span className="meta">
                    {isVideos
                      ? `${c.channel} · you gave it ${withArticle(c.score)}`
                      : `${c.count} rated · ${c.average.toFixed(1)} on average`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export default function FivePage({ origin }) {
  const { data: session, status } = useSession();
  const toast = useToast();
  const lib = useLibrary();
  const [five, setFive] = useState(null);
  const [candidates, setCandidates] = useState(null);
  const [picking, setPicking] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status !== 'authenticated') return;
    let gone = false;
    Promise.all([
      fetch('/api/five?user=me').then((r) => (r.ok ? r.json() : Promise.reject(r))),
      fetch('/api/five/candidates').then((r) => (r.ok ? r.json() : { videos: [], creators: [] })),
    ])
      .then(([f, c]) => {
        if (gone) return;
        setFive(f);
        setCandidates(c);
      })
      .catch(() => !gone && setFive({ videos: [], creators: [], owner: null, failed: true }));
    return () => {
      gone = true;
    };
  }, [status]);

  const save = useCallback(
    async (next, previous) => {
      setFive(next);
      setBusy(true);
      try {
        const res = await fetch('/api/five', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(toBody(next)),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || 'That didn’t save. Try again in a moment.');
        setFive(body);
      } catch (error) {
        setFive(previous);
        toast(error.message);
      } finally {
        setBusy(false);
      }
    },
    [toast]
  );

  if (status === 'loading') return <Loading />;
  if (status !== 'authenticated') {
    return (
      <SignInPrompt
        title="Your five"
        body="Five videos and five creators that say something about you, on a card you can draw on and share. It takes a minute."
      />
    );
  }
  if (!five) return <Loading />;

  const listKey = (kind) => (kind === 'video' ? 'videos' : 'creators');
  const update = (kind, fn) => {
    const key = listKey(kind);
    const next = { ...five, [key]: fn([...five[key]]).map((x, i) => ({ ...x, position: i + 1 })) };
    save(next, five);
  };
  const add = (kind) => (item) => {
    const key = listKey(kind);
    if (five[key].length >= FIVE) {
      toast('That’s five already. Take one out to make room.');
      return;
    }
    update(kind, (list) => [...list, { videoId: item.videoId, title: item.title, name: item.name, channel: item.channel, note: null }]);
    if (five[key].length + 1 >= FIVE) setPicking(null);
  };
  const move = (kind) => (i, by) =>
    update(kind, (list) => {
      const j = i + by;
      if (j < 0 || j >= list.length) return list;
      [list[i], list[j]] = [list[j], list[i]];
      return list;
    });
  const remove = (kind) => (i) => update(kind, (list) => list.filter((_, k) => k !== i));
  const note = (kind) => (i, value) => {
    const key = listKey(kind);
    setFive((f) => ({ ...f, [key]: f[key].map((x, k) => (k === i ? { ...x, note: value } : x)) }));
  };
  const noteDone = () => save(five, five);
  const rate = (item, n) => lib.rate({ id: item.videoId, title: item.title, channel: item.channel }, n).catch((e) => toast(e.message));

  const owner = five.owner || { id: session.user?.id, name: session.user?.name, publicProfile: false };
  const base = origin || (typeof window !== 'undefined' ? window.location.origin : '');
  const host = base.replace(/^https?:\/\//, '');
  const url = owner.publicProfile ? `${base}/five/${owner.id}?ref=card` : `${base}/five?ref=card`;
  const any = five.videos.length > 0 || five.creators.length > 0;

  return (
    <>
      <Head>
        <title>{`Your five — ${BRAND.name}`}</title>
      </Head>
      <SocialMeta
        title={`Make your five — ${BRAND.name}`}
        description="Five videos and five creators that say something about you, on a card you can draw on and share."
        url={origin ? `${origin}/five` : null}
      />
      <div className="page five-page">
        <header className="page-head">
          <h1 className="h1">
            Your <em>five</em>
          </h1>
          <p className="lede">
            Five videos and five creators that say something about you. Put them in order, add a line of your own if you
            like, then make a card to share.
          </p>
        </header>

        <div className="five-cols">
          <div>
            <Column
              kind="video"
              items={five.videos}
              onOpen={() => setPicking('video')}
              onMove={move('video')}
              onRemove={remove('video')}
              onNote={note('video')}
              onNoteDone={noteDone}
              ratingOf={lib.ratingOf}
              rate={rate}
            />
            {picking === 'video' && (
              <Picker
                kind="video"
                candidates={candidates}
                chosen={five.videos.map((v) => v.videoId)}
                onAdd={add('video')}
                onClose={() => setPicking(null)}
                busy={busy}
              />
            )}
          </div>
          <div>
            <Column
              kind="creator"
              items={five.creators}
              onOpen={() => setPicking('creator')}
              onMove={move('creator')}
              onRemove={remove('creator')}
              onNote={note('creator')}
              onNoteDone={noteDone}
              ratingOf={lib.ratingOf}
              rate={rate}
            />
            {picking === 'creator' && (
              <Picker
                kind="creator"
                candidates={candidates}
                chosen={[...five.creators.map((c) => c.videoId), ...five.creators.map((c) => (c.channelId ? c.channelId : `name:${(c.name || '').toLowerCase()}`))]}
                onAdd={add('creator')}
                onClose={() => setPicking(null)}
                busy={busy}
              />
            )}
          </div>
        </div>

        {any && (
          <section className="section five-share" aria-labelledby="five-card">
            <div className="section__head">
              <h2 id="five-card" className="h2">
                Make the <em>card</em>
              </h2>
            </div>
            <FiveStudio
              five={{ ...five, owner }}
              url={url}
              host={host}
              address={previewAddress()}
              canSign={!!owner.name}
              privateNote={owner.publicProfile ? null : 'Your profile is private, so the link opens a page to make a five, not yours.'}
            />
          </section>
        )}
      </div>
    </>
  );
}

export async function getStaticProps() {
  const { siteOrigin } = await import('../../lib/site');
  return { props: { origin: siteOrigin() } };
}
