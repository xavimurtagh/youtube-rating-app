import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import { Loading, SignInPrompt } from '../../components/Layout';
import LayoutChoice from '../../components/LayoutChoice';
import { useToast } from '../../components/Toast';
import { BRAND } from '../../lib/brand';
import { plural } from '../../lib/format';
import { LIST_DESCRIPTION_MAX, LIST_TITLE_MAX } from '../../lib/lists';

/** Your lists, the lists you saved, and a new one. */
export default function Lists() {
  const { status } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [layout, setLayout] = useState('ranked');
  const [busy, setBusy] = useState(false);
  // ?new=tiers, from a link in a post: the form starts as a tier list.
  const startTiers = router.query.new === 'tiers';

  useEffect(() => {
    if (startTiers) setLayout('tiers');
  }, [startTiers]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/lists?user=me')
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then(setData)
      .catch(() => setData({ lists: [], saved: [], failed: true }));
  }, [status]);

  if (status === 'loading') return <Loading />;
  if (status !== 'authenticated') {
    if (startTiers) {
      return <SignInPrompt title="Make your own tier list" body="Put the videos you love from S to D, then share the card. Your friends can save it, or argue with it." />;
    }
    return <SignInPrompt title="Lists" body="Make a list for a mood, a person or a rainy Sunday. Share it, or save someone else’s." />;
  }

  const create = async (ev) => {
    ev.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/lists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, isPublic, layout }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'That didn’t work. Try again in a moment.');
      router.push(`/lists/${body.id}`);
    } catch (error) {
      toast(error.message);
      setBusy(false);
    }
  };

  return (
    <>
      <Head>
        <title>{`Lists — ${BRAND.name}`}</title>
      </Head>
      <div className="page">
        <header className="page-head">
          <h1 className="h1">Lists</h1>
          <p className="lede">Make a list for a mood, a person or a rainy Sunday. Share it, or save someone else’s.</p>
        </header>

        <form className="new-list" onSubmit={create} aria-label="Make a list">
          <input
            className="field new-list__title"
            value={title}
            maxLength={LIST_TITLE_MAX}
            onChange={(ev) => setTitle(ev.target.value)}
            placeholder={layout === 'tiers' ? 'Call it something, like “Every video essay I’ve finished, ranked”' : 'Call it something, like “Explainers that made me cry”'}
            aria-label="The list’s title"
          />
          <input
            className="field"
            value={description}
            maxLength={LIST_DESCRIPTION_MAX}
            onChange={(ev) => setDescription(ev.target.value)}
            placeholder="A line about it (optional)"
            aria-label="A line about the list"
          />
          <div className="new-list__foot">
            <LayoutChoice value={layout} onChange={setLayout} />
            <label className="check">
              <input type="checkbox" checked={isPublic} onChange={(ev) => setIsPublic(ev.target.checked)} />
              Anyone with the link can see it
            </label>
            <button type="submit" className="btn" disabled={busy || !title.trim()}>
              Make the list
            </button>
          </div>
        </form>

        {!data ? (
          <Loading />
        ) : (
          <>
            <section className="section">
              <div className="section__head">
                <h2 className="h2">Your lists</h2>
                <span className="meta">{plural(data.lists.length, 'list')}</span>
              </div>
              {data.lists.length === 0 ? (
                <p className="prose">Nothing yet. Make one above, or add any video to a list from its page.</p>
              ) : (
                <ul className="list-rows">
                  {data.lists.map((l) => (
                    <li key={l.id}>
                      <Link href={`/lists/${l.id}`} className="list-row">
                        <span className="list-row__title">{l.title}</span>
                        <span className="meta">
                          {plural(l.count, 'video')}
                          {l.tiers ? ' · tier list' : ''}
                          {l.isPublic ? '' : ' · private'}
                          {l.saves ? ` · saved by ${plural(l.saves, 'person', 'people')}` : ''}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="section">
              <div className="section__head">
                <h2 className="h2">Lists you saved</h2>
              </div>
              {data.saved.length === 0 ? (
                <p className="prose">When someone shares a list you like, save it and it’ll be here.</p>
              ) : (
                <ul className="list-rows">
                  {data.saved.map((l) => (
                    <li key={l.id}>
                      <Link href={`/lists/${l.id}`} className="list-row">
                        <span className="list-row__title">{l.title}</span>
                        <span className="meta">
                          {plural(l.count, 'video')}
                          {l.by ? ` · by ${l.by}` : ''}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </>
  );
}
