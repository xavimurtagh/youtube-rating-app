import { useEffect, useRef, useState } from 'react';
import { useToast } from './Toast';
import InkLayer from './InkLayer';
import { drawFiveCard, SHAPES } from './FiveCard';
import { EDITIONS, EDITION_ORDER } from '../lib/editions';
import { drawInk, TOOLS, STAMPS } from '../lib/ink';
import { fiveHeading } from '../lib/five';

const HINTS = {
  pen: 'Draw with a finger, a stylus or the mouse.',
  marker: 'Run it over a line to highlight it.',
  text: 'Tap where the words should go, then type.',
  stamp: 'Tap to stamp it. Each one lands a little crooked.',
  eraser: 'Rub out what you added. The card underneath stays.',
};

const HEADINGS = ['five', 'watch', 'year'];

/**
 * The card studio: choose what's on your card, its heading, its print and its
 * size, then draw, write and stamp on it. What you add is yours alone, which
 * is the point: no two cards come out the same.
 */
export default function FiveStudio({ five, url, host, address, canSign, privateNote }) {
  const toast = useToast();
  const hasVideos = five.videos.length > 0;
  const hasCreators = five.creators.length > 0;
  const [what, setWhat] = useState(hasVideos && hasCreators ? 'both' : hasVideos ? 'videos' : 'creators');
  const [heading, setHeading] = useState('five');
  const [edition, setEdition] = useState('programme');
  const [shape, setShape] = useState('story');
  const [showScores, setShowScores] = useState(true);
  const [sign, setSign] = useState(!!canSign);
  const [tool, setTool] = useState(null);
  const [pen, setPen] = useState(0);
  const [stamp, setStamp] = useState('date');
  const [drawings, setDrawings] = useState({ story: [], post: [], square: [] });
  const [past, setPast] = useState({ story: [], post: [], square: [] });
  const [ready, setReady] = useState(false);
  const [image, setImage] = useState(null);
  const baseRef = useRef(null);

  useEffect(() => {
    if (what === 'videos' && !hasVideos) setWhat(hasCreators ? 'creators' : 'videos');
    if (what === 'creators' && !hasCreators) setWhat('videos');
  }, [what, hasVideos, hasCreators]);

  const e = EDITIONS[edition];
  const color = e.pens[pen] || e.pens[0];
  const { w: W, h: H } = SHAPES[shape];
  const items = drawings[shape];
  const cardKey = JSON.stringify({ five, what, heading, edition, shape, showScores, sign: sign && canSign, host, address });

  useEffect(() => {
    let gone = false;
    setReady(false);
    drawFiveCard(baseRef.current, JSON.parse(cardKey))
      .then(() => !gone && setReady(true))
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [cardKey]);

  // The finished image (card and drawing together), kept ready so sharing is instant.
  useEffect(() => {
    if (!ready) return undefined;
    let gone = false;
    const timer = setTimeout(() => {
      const out = document.createElement('canvas');
      out.width = W;
      out.height = H;
      const ctx = out.getContext('2d');
      ctx.drawImage(baseRef.current, 0, 0);
      const ink = document.createElement('canvas');
      ink.width = W;
      ink.height = H;
      drawInk(ink.getContext('2d'), items);
      ctx.drawImage(ink, 0, 0);
      out.toBlob((blob) => {
        if (gone || !blob) return;
        const src = URL.createObjectURL(blob);
        setImage((old) => {
          if (old) URL.revokeObjectURL(old.src);
          return { blob, src };
        });
      }, 'image/png');
    }, 350);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [ready, items, W, H, cardKey]);

  const imageRef = useRef(null);
  useEffect(() => {
    imageRef.current = image;
  }, [image]);
  useEffect(() => () => imageRef.current && URL.revokeObjectURL(imageRef.current.src), []);

  const add = (item) => {
    setPast((p) => ({ ...p, [shape]: [...p[shape], items].slice(-60) }));
    setDrawings((d) => ({ ...d, [shape]: [...d[shape], item] }));
  };
  const undo = () => {
    const stack = past[shape];
    if (!stack.length) return;
    setDrawings((d) => ({ ...d, [shape]: stack[stack.length - 1] }));
    setPast((p) => ({ ...p, [shape]: stack.slice(0, -1) }));
  };
  const clear = () => {
    if (!items.length) return;
    setPast((p) => ({ ...p, [shape]: [...p[shape], items].slice(-60) }));
    setDrawings((d) => ({ ...d, [shape]: [] }));
  };

  const fileName = 'my-five.png';
  const file = image && typeof File !== 'undefined' ? new File([image.blob], fileName, { type: 'image/png' }) : null;
  const canShareFile = !!(file && typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] }));
  const shareText = 'My five. Make yours:';

  const shareCard = async () => {
    try {
      await navigator.share({ files: [file], title: 'My five', text: `${shareText} ${url}` });
    } catch {
      // Cancelled.
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied.');
    } catch {
      toast(`Copy this link: ${url}`);
    }
  };
  const shareLink = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: 'My five', text: shareText, url });
    } catch {
      // Cancelled.
    }
  };

  return (
    <div className="studio">
      <div className="studio__stage">
        <div className="studio__card" style={{ aspectRatio: `${W} / ${H}` }} data-ready={ready}>
          <canvas ref={baseRef} className="studio__base" aria-hidden="true" />
          <InkLayer
            width={W}
            height={H}
            items={items}
            onAdd={add}
            tool={tool}
            color={color}
            stamp={stamp}
            label="Your card. Pick up a tool to draw, write or stamp on it."
          />
        </div>
        <div className="studio__tools" role="toolbar" aria-label="Draw on your card">
          <div className="chips">
            {Object.entries(TOOLS).map(([key, t]) => (
              <button key={key} type="button" className="chip" aria-pressed={tool === key} onClick={() => setTool(tool === key ? null : key)}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="studio__inks" role="group" aria-label="Ink">
            {e.pens.map((c, i) => (
              <button
                key={c}
                type="button"
                className="ink-dot"
                style={{ '--ink-dot': c }}
                aria-pressed={pen === i}
                aria-label={`Ink ${i + 1} of ${e.pens.length}`}
                onClick={() => setPen(i)}
              />
            ))}
            <span className="studio__undo">
              <button type="button" className="textbtn" onClick={undo} disabled={!past[shape].length}>
                Undo
              </button>
              <button type="button" className="textbtn" onClick={clear} disabled={!items.length}>
                Clear
              </button>
            </span>
          </div>
          {tool === 'stamp' && (
            <div className="chips" role="group" aria-label="Which stamp">
              {Object.entries(STAMPS).map(([key, s]) => (
                <button key={key} type="button" className="chip" aria-pressed={stamp === key} onClick={() => setStamp(key)}>
                  {s.label}
                </button>
              ))}
            </div>
          )}
          <p className="meta">{tool ? HINTS[tool] : 'Pick up a tool to draw, write or stamp on it. What you add makes it yours.'}</p>
        </div>
      </div>

      <div className="studio__side">
        <div className="filters studio__options">
          <div className="filters__row">
            <span className="filters__label">On it</span>
            <div className="chips">
              <button type="button" className="chip" aria-pressed={what === 'videos'} disabled={!hasVideos} onClick={() => setWhat('videos')}>
                Videos
              </button>
              <button type="button" className="chip" aria-pressed={what === 'creators'} disabled={!hasCreators} onClick={() => setWhat('creators')}>
                Creators
              </button>
              <button type="button" className="chip" aria-pressed={what === 'both'} disabled={!hasVideos || !hasCreators} onClick={() => setWhat('both')}>
                Both
              </button>
            </div>
          </div>
          <div className="filters__row">
            <span className="filters__label">Heading</span>
            <div className="chips">
              {HEADINGS.map((h) => (
                <button key={h} type="button" className="chip" aria-pressed={heading === h} onClick={() => setHeading(h)}>
                  {fiveHeading(h).join(' ')}
                </button>
              ))}
            </div>
          </div>
          <div className="filters__row">
            <span className="filters__label">Print</span>
            <div className="chips">
              {EDITION_ORDER.map((key) => (
                <button key={key} type="button" className="chip chip--edition" aria-pressed={edition === key} onClick={() => setEdition(key)}>
                  <span className="edition-swatch" style={{ '--sw-paper': EDITIONS[key].coat || EDITIONS[key].paper, '--sw-ink': EDITIONS[key].accent }} aria-hidden="true" />
                  {EDITIONS[key].name}
                </button>
              ))}
            </div>
          </div>
          <div className="filters__row">
            <span className="filters__label">Size</span>
            <div className="chips">
              {Object.entries(SHAPES).map(([key, s]) => (
                <button key={key} type="button" className="chip" aria-pressed={shape === key} onClick={() => setShape(key)}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <div className="filters__row">
            <span className="filters__label">Details</span>
            <div className="studio__checks">
              <label className="check">
                <input type="checkbox" checked={showScores} onChange={(ev) => setShowScores(ev.target.checked)} /> Show my scores
              </label>
              {canSign && (
                <label className="check">
                  <input type="checkbox" checked={sign} onChange={(ev) => setSign(ev.target.checked)} /> Sign it
                </label>
              )}
            </div>
          </div>
        </div>

        <div className="share-panel__actions">
          {canShareFile ? (
            <button type="button" className="btn" onClick={shareCard}>
              Share the card
            </button>
          ) : image ? (
            <a className="btn" href={image.src} download={fileName}>
              Save the card
            </a>
          ) : (
            <span className="btn" aria-disabled="true">
              Drawing…
            </span>
          )}
          <button type="button" className="btn btn--ghost" onClick={shareLink}>
            Share the link
          </button>
        </div>
        <p className="share-panel__url">
          <span className="meta">{url.replace(/^https?:\/\//, '')}</span>
          <button type="button" className="textbtn" onClick={copy}>
            Copy
          </button>
        </p>
        {privateNote && <p className="meta">{privateNote}</p>}
      </div>
    </div>
  );
}
