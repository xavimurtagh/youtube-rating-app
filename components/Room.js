import '@fontsource/caprasimo/400.css';
import '@fontsource/gochi-hand/400.css';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import RoomFilm from './RoomFilm';
import RoomMaker from './RoomMaker';
import { RoomKeys } from './RoomKeys';
import { PICTURE } from './room/project';
import { stillUrls } from '../lib/format';
import { DEFAULT_ROOM, PETS, ROOM_SLEEVES, roomTitle } from '../lib/room';
import { readRoom, writeLook, writeRoom } from '../lib/roomKeep';

const RoomCard = dynamic(() => import('./RoomCard'), { ssr: false });

function Icon({ children }) {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

/** The video on the laptop. YouTube's picture sits on the screen as it is; until it loads, a title card shows. */
function Picture({ video, innerRef, hidden }) {
  const urls = useMemo(() => (video ? stillUrls(video.id, 'md') : []), [video]);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(null);
  const id = video ? video.id : null;
  useEffect(() => setIndex(0), [id]);

  // YouTube answers missing sizes with a tiny grey placeholder, and refuses some outright.
  const settle = (img) => (img.naturalWidth <= 120 ? setIndex((n) => n + 1) : setShown(id));
  const src = urls[index];
  useEffect(() => {
    // The server puts the first picture in the page, so it can arrive before React is listening for it.
    if (src && innerRef.current?.complete) settle(innerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  return (
    <img
      ref={innerRef}
      className="room__picture"
      width={PICTURE.width}
      height={PICTURE.height}
      src={src}
      alt=""
      hidden={!src}
      data-shown={(shown === id && !hidden) || undefined}
      onError={() => setIndex((n) => n + 1)}
      onLoad={(e) => settle(e.currentTarget)}
    />
  );
}

/**
 * Your room: a laptop by the window with a video on it, a desk with a few of
 * your things, and your favourites on the wall as record sleeves. The page
 * around it says which video is up and what rating it does; the room looks after
 * the picture, the player, the choices and the postcard. Works as a still with
 * buttons where the browser can't paint it.
 *
 * `wall` is what `sleeves()` returns, and `justRated` the id of the video whose
 * score is showing for a moment. `rated` is everything they've rated, for the
 * link they can send. `visiting` is someone else's room, to look round but not
 * to change (see Visit). `card` draws a dialog over the room, given its stage.
 */
export default function Room({ copy, join, video, why, wall, rated = wall, visiting = null, justRated = null, score = null, status, onRate, actions, instead, card: ownCard = null }) {
  const root = useRef(null);
  const host = useRef(null);
  const picture = useRef(null);
  const stage = useRef(null);
  const makeButton = useRef(null);
  const [room, setRoom] = useState(visiting || DEFAULT_ROOM);
  const [ready, setReady] = useState(false);
  const [painted, setPainted] = useState(false);
  const [evening, setEvening] = useState(false);
  const [making, setMaking] = useState(false);
  const [sound, setSound] = useState(false);
  const [film, setFilm] = useState(null);
  const [card, setCard] = useState(false);
  const watch = useRef(null);
  const watchButton = useRef(null);

  watch.current = () => video && !film && setFilm(video);

  useEffect(() => {
    let gone = false;
    const first = visiting || readRoom();
    setRoom(first);
    import('./room/stage')
      .then(({ createStage }) =>
        createStage(host.current, {
          room: first,
          picture: picture.current,
          hint: first.view === 'rain' ? 'pull the evening in' : 'pull the sun down',
          onPlay: () => watch.current(),
          onEvening: setEvening,
        })
      )
      .then((made) => {
        if (gone) return made?.destroy();
        stage.current = made;
        setPainted(!!made?.painted);
        setReady(true);
      })
      // The still picture and every button are already there.
      .catch((error) => console.error('Room:', error));
    return () => {
      gone = true;
      stage.current?.destroy();
      stage.current = null;
    };
    // Once: a different room to visit is a different Room.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready) stage.current?.setSleeves(wall, justRated);
  }, [ready, wall, justRated]);
  useEffect(() => {
    if (ready) stage.current?.setFilm(video);
  }, [ready, video]);

  // Back to the button once the player has really gone: nothing behind an open dialog takes focus.
  const wasWatching = useRef(false);
  useEffect(() => {
    if (wasWatching.current && !film) watchButton.current?.focus({ preventScroll: true });
    wasWatching.current = !!film;
  }, [film]);

  const change = (next) => {
    const kept = writeRoom(next);
    writeLook('room'); // Someone who's made the room theirs should find it again after signing in.
    setRoom(kept);
    stage.current?.setRoom(kept);
  };
  const toggleSound = () => {
    stage.current?.setSound(!sound);
    setSound(!sound);
  };
  const doneMaking = () => {
    setMaking(false);
    makeButton.current?.focus({ preventScroll: true });
  };
  const corners = useCallback(() => stage.current?.corners(), []);
  const light = useCallback((n) => stage.current?.setScore(n), []);
  const dim = useCallback((k) => stage.current?.dim(k), []);

  return (
    <section className={`room${making ? ' is-making' : ''}${film ? ' is-watching' : ''}`} ref={root} aria-label={visiting ? roomTitle(visiting.name) : 'Your room'}>
      <div className={`room__stage${ready ? ' is-ready' : ''}`} ref={host}>
        <Picture video={video} innerRef={picture} hidden={!ready || !!film} />
      </div>

      <div className="room__side">
        <div className="room__copy">{copy}</div>
        {join && <div className="room__join">{join}</div>}
        <div className="room__tools">
          {!visiting && (painted || !ready) && (
            <button type="button" className="room-btn room-btn--dark" ref={makeButton} aria-expanded={making} onClick={() => setMaking(!making)}>
              Make it yours
            </button>
          )}
          {!visiting && ready && wall.length === ROOM_SLEEVES && (
            <button type="button" className="room-btn room-btn--dark" onClick={() => setCard(true)}>
              Share
            </button>
          )}
          {painted && (
            <span className="room__pair">
              <button
                type="button"
                className="room-btn room-btn--dark room-btn--round"
                aria-label={evening ? 'Bring the sun back' : 'Make it evening'}
                title={evening ? 'Bring the sun back' : 'Make it evening'}
                onClick={() => stage.current?.setSun(!evening)}
              >
                <Icon>
                  {evening ? (
                    <>
                      <circle cx="12" cy="12" r="4.2" />
                      <path d="M12 2.8v1.8m0 14.8v1.8M2.8 12h1.8m14.8 0h1.8M5.5 5.5l1.3 1.3m10.4 10.4 1.3 1.3m0-13-1.3 1.3M6.8 17.2l-1.3 1.3" />
                    </>
                  ) : (
                    <path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z" />
                  )}
                </Icon>
              </button>
              <button type="button" className="room-btn room-btn--dark room-btn--round" aria-pressed={sound} aria-label="Sound" onClick={toggleSound}>
                <Icon>
                  <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
                  <path d={sound ? 'M15.5 9a4.2 4.2 0 0 1 0 6m2.7-8.6a8 8 0 0 1 0 11.2' : 'm16 9.5 5 5m0-5-5 5'} />
                </Icon>
              </button>
              <button type="button" className="room-btn room-btn--dark room__pet" onClick={() => stage.current?.pet()}>
                Stroke the {PETS[room.pet].toLowerCase()}
              </button>
            </span>
          )}
        </div>
      </div>

      <div className="room__dock">
        {instead || (
          <>
            <div className="room__now" aria-live="polite">
              {status || (
                <>
                  <h2>{video ? video.title : ''}</h2>
                  <p>{why || (video && video.channel)}</p>
                </>
              )}
            </div>
            <RoomKeys label={video ? `Rate ${video.title}` : 'Rate it'} value={score} onRate={onRate} onShow={light} />
            <div className="room__actions">
              {actions}
              {video && (
                <button type="button" ref={watchButton} onClick={() => watch.current()}>
                  Watch it
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {making && <RoomMaker room={room} onChange={change} onClose={doneMaking} />}
      {film && (
        <RoomFilm
          video={film}
          corners={ready ? corners : undefined}
          dim={ready ? dim : undefined}
          onClose={() => setFilm(null)}
          onRate={onRate}
        />
      )}
      {card && <RoomCard stage={stage.current} room={room} sleeves={wall} rated={rated} onName={(name) => change({ ...room, name })} onClose={() => setCard(false)} />}
      {ownCard && ownCard(stage.current)}
    </section>
  );
}
