import { useEffect, useState } from 'react';
import { useToast } from './Toast';
import { useLibrary } from '../contexts/LibraryContext';
import { clearHost, readHost } from '../lib/roomKeep';

/**
 * Someone whose room you've been round to, to follow now you have an account.
 * Their name comes from their profile, never from the link, and it isn't
 * offered if they've gone private, it's you, or you follow them already.
 */
export function useHost() {
  const lib = useLibrary();
  const toast = useToast();
  const [host, setHost] = useState(null);

  useEffect(() => {
    const id = lib.synced && readHost();
    if (!id) return undefined;
    let gone = false;
    fetch(`/api/profile/${id}`, { credentials: 'include' })
      .then(async (res) => {
        const p = res.ok ? await res.json() : null;
        if (gone || (!p && res.status !== 404)) return;
        if (!p || !p.name || p.isPrivate || p.isFollowing || p.viewerId === p.id) clearHost();
        else setHost({ id: p.id, name: p.name.trim().split(/\s+/)[0] });
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [lib.synced]);

  const dismiss = () => {
    clearHost();
    setHost(null);
  };
  const follow = async () => {
    const res = await fetch(`/api/follow/${host.id}`, { method: 'POST', credentials: 'include' }).catch(() => null);
    if (!res || !res.ok) return toast('That didn’t work. Try again in a moment.', { tone: 'error' });
    toast(`You’re following ${host.name}.`);
    dismiss();
  };
  return { host, follow, dismiss };
}

/** The offer, on Today: in the room's own buttons, or as a line on the plain page. */
export default function FollowHost({ inRoom = false }) {
  const { host, follow, dismiss } = useHost();
  if (!host) return null;
  if (inRoom)
    return (
      <>
        <button type="button" className="room-btn" onClick={follow}>
          Follow {host.name}
        </button>
        <p className="fineprint">
          You’ve been round to their room.{' '}
          <button type="button" className="room-link" onClick={dismiss}>
            Not now
          </button>
        </p>
      </>
    );
  return (
    <div className="banner">
      <span>You’ve been round to {host.name}’s room. Follow them to see what they rate?</span>
      <span className="banner__actions">
        <button type="button" className="btn btn--small" onClick={follow}>
          Follow {host.name}
        </button>
        <button type="button" className="textbtn" onClick={dismiss}>
          Not now
        </button>
      </span>
    </div>
  );
}
