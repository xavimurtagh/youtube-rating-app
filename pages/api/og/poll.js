import { ImageResponse } from 'next/og';
import { phaseOf, pollConfig, pollDay, pollName } from '../../../lib/polls';
import { BRAND } from '../../../lib/brand';

/**
 * The poll's link preview (Open Graph image, 1200 × 630): what WhatsApp,
 * iMessage, Discord, Bluesky and the rest show when someone pastes the link.
 * Drawn like the poll page: programme paper, the serif headline, the year as
 * a hairline poster numeral, and a strip of sprocket marks. The words follow
 * the phase, worked out when the image is asked for.
 */
export const config = { runtime: 'edge' };

// Loaded on the first request (not when the module loads, which is too early
// for the edge runtime's bundled assets) and kept for the next.
let fonts = null;
function loadFonts() {
  if (!fonts) {
    const get = (url) => fetch(url).then((res) => res.arrayBuffer());
    fonts = Promise.all([
      get(new URL('../../../node_modules/@fontsource/newsreader/files/newsreader-latin-400-normal.woff', import.meta.url)),
      get(new URL('../../../node_modules/@fontsource/newsreader/files/newsreader-latin-400-italic.woff', import.meta.url)),
      get(new URL('../../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff', import.meta.url)),
    ]).catch((error) => {
      fonts = null;
      throw error;
    });
  }
  return fonts;
}

const C = { paper: '#f3efe7', deboss: '#e7e0d3', ink: '#1a1815', ink2: '#534d45', ink3: '#6c655c', rule: '#d9d2c6', accent: '#c0651e' };

function phaseLine(poll, phase) {
  if (phase === 'upcoming') return `Nominations open on ${pollDay(poll.opensAt)}.`;
  if (phase === 'nominations') return `Nominations are open until ${pollDay(poll.votingAt, { lastDay: true })}.`;
  if (phase === 'voting') return `Voting is open until ${pollDay(poll.closesAt, { lastDay: true })}.`;
  if (phase === 'counting') return `Voting has closed. Results on ${pollDay(poll.publishedAt)}.`;
  return 'The results are in.';
}

export default async function handler(req) {
  const url = new URL(req.url);
  const poll = pollConfig(url.searchParams.get('slug') || '') || pollConfig('2026');
  const phase = phaseOf(poll);
  const [serifData, italicData, monoData] = await loadFonts();
  const lit = { upcoming: 2, nominations: 5, voting: 8, counting: 9, results: 10 }[phase];

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: C.paper, padding: '64px 72px' }}>
        <div
          style={{
            position: 'absolute',
            right: -36,
            top: -70,
            fontFamily: 'Newsreader Italic',
            fontSize: 470,
            lineHeight: 1,
            // The poster numeral, debossed: one shade darker than the paper
            // (image renderers can't draw outlined text).
            color: C.deboss,
            letterSpacing: -24,
          }}
        >
          {`’${String(poll.year).slice(2)}`}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%' }}>
          <div style={{ display: 'flex', fontFamily: 'Plex Mono', fontSize: 22, letterSpacing: 3, color: C.ink3 }}>
            {`${pollName(BRAND.name).toUpperCase()} · MEMBERS’ CHOICE`}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontFamily: 'Newsreader', fontSize: 104, lineHeight: 1, letterSpacing: -3, color: C.ink }}>
              The best of
            </div>
            <div style={{ display: 'flex', fontSize: 104, lineHeight: 1.05, letterSpacing: -3, color: C.ink }}>
              <span style={{ fontFamily: 'Newsreader' }}>YouTube in</span>
              <span style={{ fontFamily: 'Newsreader Italic', marginLeft: 26 }}>{poll.year}</span>
            </div>
            <div style={{ display: 'flex', marginTop: 28, fontFamily: 'Newsreader Italic', fontSize: 38, color: C.ink2 }}>
              {phaseLine(poll, phase)}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex' }}>
              {Array.from({ length: 10 }, (_, i) => (
                <div key={i} style={{ width: 14, height: 30, marginRight: 12, borderRadius: 2, background: i < lit ? C.accent : C.rule }} />
              ))}
            </div>
            <div style={{ display: 'flex', fontFamily: 'Plex Mono', fontSize: 24, color: C.ink2 }}>
              {`${url.host}/polls/${poll.slug}`}
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'Newsreader', data: serifData, style: 'normal', weight: 400 },
        { name: 'Newsreader Italic', data: italicData, style: 'normal', weight: 400 },
        { name: 'Plex Mono', data: monoData, style: 'normal', weight: 500 },
      ],
      headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=3600' },
    }
  );
}
