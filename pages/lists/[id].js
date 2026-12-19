import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Still from '../../components/Still';
import LayoutChoice from '../../components/LayoutChoice';
import SharePanel from '../../components/SharePanel';
import SocialMeta from '../../components/SocialMeta';
import { Consent, Loading } from '../../components/Layout';
import { useSignIn } from '../../components/Human';
import { useToast } from '../../components/Toast';
import { BRAND } from '../../lib/brand';
import { minutesLabel, durationSeconds, plural, runningTime } from '../../lib/format';
import { groupByTier, LIST_DESCRIPTION_MAX, LIST_NOTE_MAX, LIST_TITLE_MAX, moveWithinTier, TIERS } from '../../lib/lists';
import { cleanVideoId } from '../../utils/videoUtils';

async function call(url, options) {
  const res = await fetch(url, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'That didn’t work. Try again in a moment.');
  return body;
}

const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** One list: its videos in order, with notes; the owner can change it, anyone else can save it. */
export default function ListPage({ id, meta, origin }) {
  const { status } = useSession();
  const signIn = useSignIn();
  const toast = useToast();
  const router = useRouter();
  const [list, setList] = useState(null);
  const [missing, setMissing] = useState(false);
  const [link, setLink] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [sharing, setSharing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === 'loading') return;
    call(`/api/lists/${id}`)
      .then(setList)
      .catch(() => setMissing(true));
  }, [id, status]);

  const base = origin || (typeof window !== 'undefined' ? window.location.origin : '');
  const url = `${base}/lists/${id}?ref=card`;
  const title = list?.title || meta?.title || 'A list';

  const head = (
    <>
      <Head>
        <title>{`${title} — ${BRAND.name}`}</title>
        {meta?.description && <meta name="description" content={meta.description} />}
      </Head>
      {meta && <SocialMeta title={meta.title} description={meta.description} url={origin ? `${origin}/lists/${id}` : null} />}
    </>
  );

  if (missing) {
    return (
      <>
        {head}
        <div className="page">
          <div className="empty" style={{ paddingTop: 'var(--s-9)' }}>
            <h1 className="h1">This list isn’t here</h1>
            <p className="lede">It may be private, or it may have been deleted.</p>
          </div>
        </div>
      </>
    );
  }
  if (!list) {
    return (
      <>
        {head}
        <Loading />
      </>
    );
  }

  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (error) {
      toast(error.message);
    } finally {
      setBusy(false);
    }
  };

  const add = (ev) => {
    ev.preventDefault();
    const videoId = cleanVideoId(link);
    if (!videoId) return;
    run(async () => {
      setList(await call(`/api/lists/${id}/items`, json('POST', { videoId })));
      setLink('');
      toast('Added.');
    });
  };
  const tiers = list.layout === 'tiers';
  // On a tier list the arrows move a video within its tier, never into another.
  const neighbour = (i, by) => (tiers ? moveWithinTier(list.items, i, by) : null);
  const move = (i, by) => {
    let order = list.items.map((x) => x.videoId);
    if (tiers) {
      order = neighbour(i, by);
      if (!order) return;
    } else {
      const j = i + by;
      if (j < 0 || j >= order.length) return;
      [order[i], order[j]] = [order[j], order[i]];
    }
    run(async () => setList(await call(`/api/lists/${id}/items`, json('PATCH', { order }))));
  };
  const place = (videoId, tier) => run(async () => setList(await call(`/api/lists/${id}/items`, json('PATCH', { videoId, tier }))));
  const remove = (videoId) => run(async () => setList(await call(`/api/lists/${id}/items?videoId=${videoId}`, { method: 'DELETE' })));
  const saveNote = (videoId, note) => run(async () => setList(await call(`/api/lists/${id}/items`, json('PATCH', { videoId, note }))));
  const setNote = (videoId, note) => setList((l) => ({ ...l, items: l.items.map((x) => (x.videoId === videoId ? { ...x, note } : x)) }));

  const saveDetails = (ev) => {
    ev.preventDefault();
    run(async () => {
      setList(await call(`/api/lists/${id}`, json('PATCH', draft)));
      setEditing(false);
    });
  };
  const destroy = () =>
    run(async () => {
      await call(`/api/lists/${id}`, { method: 'DELETE' });
      router.push('/lists');
    });
  const toggleSave = () => {
    if (status !== 'authenticated') return signIn({ callbackUrl: `/lists/${id}?ref=card` });
    return run(async () => {
      const r = await call(`/api/lists/${id}/save`, { method: list.saved ? 'DELETE' : 'POST' });
      setList((l) => ({ ...l, saved: r.saved, saveCount: r.saveCount }));
      toast(r.saved ? 'Saved to your lists.' : 'Taken out of your lists.');
    });
  };

  const facts = [
    tiers ? `a tier list of ${plural(list.items.length, 'video')}` : plural(list.items.length, 'video'),
    list.totalSeconds ? `${runningTime(list.totalSeconds)} in all` : null,
    list.saveCount ? `saved by ${plural(list.saveCount, 'person', 'people')}` : null,
    list.isPublic ? null : 'private',
  ].filter(Boolean);

  const card = {
    kind: 'list',
    brand: BRAND.name,
    year: new Date().getFullYear(),
    path: `${base.replace(/^https?:\/\//, '')}/lists/${id}`,
    list: {
      title: list.title,
      by: list.owner.name ? list.owner.name.split(/\s+/)[0] : null,
      count: list.items.length,
      meta: [plural(list.items.length, 'video'), list.totalSeconds ? runningTime(list.totalSeconds) : null].filter(Boolean).join(' · ').toUpperCase(),
      titles: list.items.map((x) => x.title),
      tiers: tiers ? groupByTier(list.items).map((g) => ({ tier: g.tier, titles: g.items.map((x) => x.title) })) : null,
    },
  };

  const entry = (v, i) => (
    <li key={v.videoId} className="programme__item">
      {!tiers && (
        <span className="programme__n" aria-hidden="true">
          {i + 1}
        </span>
      )}
      <Link href={`/watch/${v.videoId}`} className="programme__still" aria-label={v.title}>
        <Still id={v.videoId} title={v.title} />
      </Link>
      <div className="programme__body">
        <Link href={`/watch/${v.videoId}`} className="programme__title">
          {v.title}
        </Link>
        <span className="meta">
          {[v.channel, v.duration ? minutesLabel(durationSeconds(v.duration)) : null].filter(Boolean).join(' · ')}
        </span>
        {list.mine ? (
          <input
            className="five-slot__note"
            value={v.note || ''}
            maxLength={LIST_NOTE_MAX}
            placeholder="Why it’s here (optional)"
            aria-label={`Your note on ${v.title}`}
            onChange={(ev) => setNote(v.videoId, ev.target.value)}
            onBlur={(ev) => saveNote(v.videoId, ev.target.value)}
          />
        ) : (
          v.note && <p className="note">{v.note}</p>
        )}
        {list.mine && tiers && (
          <div className="chips tier-picker" role="group" aria-label={`Which tier for ${v.title}`}>
            {TIERS.map((t) => (
              <button
                key={t}
                type="button"
                className="chip chip--tier"
                aria-pressed={v.tier === t}
                disabled={busy}
                onClick={() => place(v.videoId, v.tier === t ? null : t)}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        {list.mine && (
          <div className="five-slot__moves">
            <button type="button" className="textbtn" onClick={() => move(i, -1)} disabled={busy || (tiers ? !neighbour(i, -1) : i === 0)} aria-label="Move up">
              ↑
            </button>
            <button type="button" className="textbtn" onClick={() => move(i, 1)} disabled={busy || (tiers ? !neighbour(i, 1) : i === list.items.length - 1)} aria-label="Move down">
              ↓
            </button>
            <button type="button" className="textbtn" onClick={() => remove(v.videoId)} disabled={busy} aria-label="Take it off the list">
              ×
            </button>
          </div>
        )}
      </div>
    </li>
  );

  return (
    <>
      {head}
      <div className="page">
        <header className="page-head list-head">
          <p className="meta">
            {list.owner.name ? (
              <>
                A list by{' '}
                <Link className="link" href={`/profile/${list.owner.id || 'me'}`}>
                  {list.mine ? 'you' : list.owner.name}
                </Link>
              </>
            ) : (
              'A list by a member'
            )}
          </p>
          {editing ? (
            <form className="new-list" onSubmit={saveDetails} aria-label="Change the list">
              <input
                className="field new-list__title"
                value={draft.title}
                maxLength={LIST_TITLE_MAX}
                onChange={(ev) => setDraft({ ...draft, title: ev.target.value })}
                aria-label="The list’s title"
              />
              <input
                className="field"
                value={draft.description || ''}
                maxLength={LIST_DESCRIPTION_MAX}
                onChange={(ev) => setDraft({ ...draft, description: ev.target.value })}
                placeholder="A line about it (optional)"
                aria-label="A line about the list"
              />
              <div className="new-list__foot">
                <LayoutChoice value={draft.layout} onChange={(layout) => setDraft({ ...draft, layout })} />
                <label className="check">
                  <input type="checkbox" checked={draft.isPublic} onChange={(ev) => setDraft({ ...draft, isPublic: ev.target.checked })} />
                  Anyone with the link can see it
                </label>
                <button type="button" className="textbtn" onClick={() => setEditing(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn" disabled={busy || !draft.title.trim()}>
                  Save
                </button>
              </div>
            </form>
          ) : (
            <>
              <h1 className="h1">{list.title}</h1>
              {list.description && <p className="lede">{list.description}</p>}
            </>
          )}
          <p className="meta">{facts.join(' · ')}</p>
          {list.hidden && <p className="note">An admin has taken this list down. Only you can see it.</p>}
          <div className="list-actions">
            {list.mine ? (
              !editing && (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => {
                    setDraft({ title: list.title, description: list.description || '', isPublic: list.isPublic, layout: list.layout });
                    setEditing(true);
                  }}
                >
                  Change details
                </button>
              )
            ) : (
              <button type="button" className={`btn${list.saved ? ' btn--ghost' : ''}`} onClick={toggleSave} disabled={busy}>
                {list.saved ? 'Saved to your lists' : 'Save the list'}
              </button>
            )}
            {list.isPublic && !list.hidden && (
              <button type="button" className="btn btn--ghost" onClick={() => setSharing(!sharing)} aria-expanded={sharing}>
                Share
              </button>
            )}
          </div>
        </header>

        {sharing && (
          <SharePanel
            heading="Share this list"
            note="Post the card, or send the link. Anyone can open it; saving it takes an account."
            url={url}
            shareText={`${list.title}:`}
            card={card}
            fileName="list.png"
            onClose={() => setSharing(false)}
          />
        )}

        {list.mine && (
          <form className="picker__paste list-add" onSubmit={add}>
            <input
              className="field"
              value={link}
              onChange={(ev) => setLink(ev.target.value)}
              placeholder="Paste a YouTube link to add it"
              aria-label="A YouTube link to add"
            />
            <button type="submit" className="btn btn--small" disabled={busy || !cleanVideoId(link)}>
              Add
            </button>
          </form>
        )}

        {list.items.length === 0 ? (
          <p className="prose list-empty">
            {list.mine ? 'Nothing on it yet. Paste a link above, or use “Add to a list” on any video’s page.' : 'Nothing on this list yet.'}
          </p>
        ) : (
          tiers ? (
            groupByTier(list.items).map((group) => (
              <section key={group.tier || 'none'} className="tier-group" aria-label={group.tier ? `${group.tier} tier` : 'Not placed yet'}>
                <h2 className="tier-group__head">
                  {group.tier ? <span className={`tier-group__letter${group.tier === 'S' ? ' tier-group__letter--top' : ''}`}>{group.tier}</span> : <span className="tier-group__none">Not placed yet</span>}
                </h2>
                <ol className="programme programme--tier">{group.items.map((v) => entry(v, list.items.indexOf(v)))}</ol>
              </section>
            ))
          ) : (
            <ol className="programme">{list.items.map((v, i) => entry(v, i))}</ol>
          )
        )}

        {list.mine && (
          <div className="list-danger">
            {confirming ? (
              <p className="meta">
                Delete this list? It can’t be undone.{' '}
                <button type="button" className="textbtn textbtn--danger" onClick={destroy} disabled={busy}>
                  Delete it
                </button>{' '}
                <button type="button" className="textbtn" onClick={() => setConfirming(false)}>
                  Keep it
                </button>
              </p>
            ) : (
              <button type="button" className="textbtn" onClick={() => setConfirming(true)}>
                Delete this list
              </button>
            )}
          </div>
        )}

        {!list.mine && (
          <section className="five-cta" aria-label={`About ${BRAND.name}`}>
            <p className="label">About {BRAND.name}</p>
            <p className="lede">
              A small, independent place to rate what you watch, keep lists like this one, and get a few picks that
              each come with a reason.
            </p>
            {status === 'authenticated' ? (
              <Link href="/lists" className="arrow-link">
                Your lists <span aria-hidden="true">→</span>
              </Link>
            ) : (
              <div className="poll-cta">
                <button type="button" className="btn btn--ghost" onClick={() => signIn({ callbackUrl: '/lists?ref=card' })}>
                  Have a look around
                </button>
                <Consent />
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}

/** Only what a link preview needs, and only for a public list. The page loads the rest. */
export async function getServerSideProps({ params, req, res }) {
  const { prisma } = await import('../../lib/prisma');
  const { siteOrigin } = await import('../../lib/site');
  const id = typeof params.id === 'string' ? params.id.slice(0, 64) : '';
  let meta = null;
  try {
    const list = await prisma.list.findUnique({
      where: { id },
      select: { title: true, description: true, isPublic: true, hiddenAt: true, user: { select: { name: true, publicProfile: true } }, _count: { select: { items: true } } },
    });
    if (list && list.isPublic && !list.hiddenAt) {
      const by = list.user.publicProfile ? ` by ${list.user.name.split(/\s+/)[0]}` : '';
      meta = {
        title: list.title,
        description: list.description || `A list of ${list._count.items} videos${by} on ${BRAND.name}.`,
      };
    }
  } catch (error) {
    console.error('list meta failed:', error);
  }
  res.setHeader('Cache-Control', 'private, no-store');
  return { props: { id, meta, origin: siteOrigin(req) } };
}
