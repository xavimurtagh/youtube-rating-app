import { useState } from 'react';
import Link from 'next/link';
import { useToast } from './Toast';
import { LIST_TITLE_MAX } from '../lib/lists';

async function call(url, options) {
  const res = await fetch(url, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'That didn’t work. Try again in a moment.');
  return body;
}

/**
 * "Add to a list", on a video's page: tick the lists it belongs on, or start a
 * new one with it. Opens in place, under the button.
 */
export default function AddToList({ videoId, hints }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState(null);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const body = await call(`/api/lists?user=me&contains=${videoId}`);
      setLists(body.lists);
    } catch (error) {
      toast(error.message);
      setLists([]);
    }
  };

  const toggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next) load();
  };

  const toggle = async (list) => {
    setBusy(true);
    try {
      if (list.has) {
        await call(`/api/lists/${list.id}/items?videoId=${videoId}`, { method: 'DELETE' });
      } else {
        await call(`/api/lists/${list.id}/items`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ videoId, hints }),
        });
      }
      setLists((ls) => ls.map((l) => (l.id === list.id ? { ...l, has: !l.has, count: l.count + (l.has ? -1 : 1) } : l)));
      toast(list.has ? `Taken off “${list.title}”.` : `Added to “${list.title}”.`);
    } catch (error) {
      toast(error.message);
    } finally {
      setBusy(false);
    }
  };

  const create = async (ev) => {
    ev.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      const body = await call('/api/lists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, videoId }),
      });
      setLists((ls) => [{ id: body.id, title: title.trim(), count: 1, isPublic: true, has: true }, ...(ls || [])]);
      setTitle('');
      toast('Made the list, with this video on it.');
    } catch (error) {
      toast(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="add-to-list">
      <button type="button" className="textbtn" onClick={toggleOpen} aria-expanded={open}>
        Add to a list
      </button>
      {open && (
        <div className="add-to-list__menu" role="group" aria-label="Your lists">
          {lists === null ? (
            <p className="meta">One moment…</p>
          ) : (
            lists.map((l) => (
              <label key={l.id} className="check">
                <input type="checkbox" checked={!!l.has} disabled={busy} onChange={() => toggle(l)} />
                {l.title}
              </label>
            ))
          )}
          <form className="add-to-list__new" onSubmit={create}>
            <input
              className="field"
              value={title}
              maxLength={LIST_TITLE_MAX}
              onChange={(ev) => setTitle(ev.target.value)}
              placeholder="A new list"
              aria-label="Title for a new list"
            />
            <button type="submit" className="btn btn--small" disabled={busy || !title.trim()}>
              Make it
            </button>
          </form>
          <Link href="/lists" className="meta">
            All your lists →
          </Link>
        </div>
      )}
    </div>
  );
}
