// Design-review screenshots: renders the app with realistic sample data, with
// every /api call answered in the browser, so no database or API keys are
// needed. YouTube's image and player hosts are replaced with stand-ins.
//
//   npm run dev -- -p 3123              (in one terminal)
//   node scripts/screenshots.js 1 all   (DSF 1 for review, 2 for sharing)
//   node scripts/screenshots.js 1 today-light,watch-dark
//
// The home page works out who's signed in on the server, so the browser also
// carries a real session cookie, signed with NEXTAUTH_SECRET. The dev server has
// to use the same one: put it in .env, or set it for both commands.
//
// Env: SHOTS_BASE (default http://localhost:3123), SHOTS_DIR (default
// .screenshots/), STANDINS_DIR (optional folder of photos to use as stills;
// without it, stills are flat placeholder tones), SHOTS_FULL=1 (capture
// phone-sized scenarios full-length too, not just the first screen).
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const { loadEnvConfig } = require('@next/env');
const { encode } = require('next-auth/jwt');

const ROOT = path.join(__dirname, '..');
const OUT = process.env.SHOTS_DIR || path.join(ROOT, '.screenshots');
const SRC = process.env.STANDINS_DIR || null;
const BASE = process.env.SHOTS_BASE || 'http://localhost:3123';
loadEnvConfig(ROOT, true);
const SECRET = process.env.NEXTAUTH_SECRET;
if (!SECRET) {
  console.error('Set NEXTAUTH_SECRET (any value), the same for the dev server and this script.');
  process.exit(1);
}
fs.mkdirSync(OUT, { recursive: true });

const DSF = Number(process.argv[2] || 1);
const WANT = (process.argv[3] || 'all').split(',');

// ---------- sample content ----------
const V = {
  kurosawa001: ['Akira Kurosawa — Composing Movement', 'Every Frame a Painting', 'Film & Animation', 'PT8M31S', '2015-03-20'],
  theegg00001: ['The Egg — A Short Story', 'Kurzgesagt – In a Nutshell', 'Education', 'PT7M54S', '2019-09-15'],
  tinydesk001: ['Mac Miller: Tiny Desk Concert', 'NPR Music', 'Music', 'PT16M2S', '2018-08-27'],
  neuralnet01: ['But what is a neural network?', '3Blue1Brown', 'Education', 'PT18M40S', '2017-10-05'],
  foodlabeggs: ['The Food Lab: Perfect Scrambled Eggs, Three Ways', 'J. Kenji López-Alt', 'Howto & Style', 'PT12M10S', '2021-02-11'],
  linegoesup1: ['Line Goes Up — The Problem With NFTs', 'Folding Ideas', 'Film & Animation', 'PT2H18M17S', '2022-01-21'],
  synchroniz1: ['The Surprising Secret of Synchronization', 'Veritasium', 'Education', 'PT20M57S', '2021-03-31'],
  khruangbin1: ['Khruangbin — Full Performance (Live on KEXP)', 'KEXP', 'Music', 'PT25M3S', '2018-04-30'],
  planesfast1: ['Why Planes Don’t Fly Faster', 'Wendover Productions', 'Education', 'PT14M2S', '2019-06-12'],
  arrivalsp01: ['Arrival — Communication & Language', 'Lessons from the Screenplay', 'Film & Animation', 'PT15M33S', '2017-02-08'],
  artofcode01: ['The Art of Code', 'NDC Conferences', 'Science & Technology', 'PT1H0M53S', '2018-02-07'],
  catstables1: ['Why Cats Push Things Off Tables', 'SciShow', 'Education', 'PT4M58S', '2020-11-03'],
  friendpix01: ['How Pixar Writes a Story', 'Lessons from the Screenplay', 'Film & Animation', 'PT17M4S', '2020-04-02'],
  friendpaak1: ['Anderson .Paak & The Free Nationals: Tiny Desk Concert', 'NPR Music', 'Music', 'PT15M51S', '2016-08-01'],
  friendsr711: ['The Engineering of the SR-71 Blackbird', 'Real Engineering', 'Science & Technology', 'PT21M9S', '2019-07-26'],
  friendbread: ['Baking Bread With a 150-Year-Old Starter', 'Ethan Chlebowski', 'Howto & Style', 'PT13M40S', '2022-03-18'],
};
const IMG = {
  kurosawa001: 'camera.png', theegg00001: 'hubble_deep_field.jpg', tinydesk001: 'brick.png', neuralnet01: 'moon.png',
  foodlabeggs: 'coffee.png', linegoesup1: 'coins.png', synchroniz1: 'astronaut.png', khruangbin1: 'retina.jpg',
  planesfast1: 'rocket.jpg', arrivalsp01: 'horse.png', artofcode01: 'ihc.png', catstables1: 'chelsea.png',
};
const POOL = ['camera.png', 'hubble_deep_field.jpg', 'astronaut.png', 'rocket.jpg', 'coffee.png', 'moon.png', 'motorcycle_left.png', 'chelsea.png', 'retina.jpg', 'ihc.png', 'grass.png', 'motorcycle_right.png', 'coins.png', 'brick.png'];
const imgFor = (id) => IMG[id] || POOL[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % POOL.length];

// Flat, film-toned placeholders when no stand-in photos are available.
const TONES = [['#5b4a3a', '#2c241d'], ['#3e4a44', '#1f2622'], ['#6b5640', '#352a1f'], ['#47404f', '#231f28'], ['#5d3b32', '#2e1d19'], ['#3b4652', '#1c2229'], ['#706650', '#383327'], ['#4f3d45', '#271e22']];
function placeholder(id) {
  const [a, b] = TONES[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="${a}"/><rect y="430" width="1280" height="290" fill="${b}"/><circle cx="930" cy="250" r="90" fill="${b}" opacity=".55"/></svg>`;
}

const video = (id) => {
  const v = V[id] || MINE.find((m) => m[0] === id)?.slice(1) || HISTORY.find((h) => h[0] === id)?.slice(1);
  if (!v) return { id };
  return { id, title: v[0], channel: v[1], category: v[2] || null };
};

const rec = (id, avg, count, because, source) => ({
  video: video(id), matchScore: Math.round(avg * 10), avgRating: avg, recommenderCount: count, source, because, reason: '',
});

const RECS = [
  rec('kurosawa001', 9.1, 3, { kind: 'neighbour', name: 'Sam Okafor', similarity: 82, rating: 9 }, 'similar_users'),
  rec('theegg00001', 8.9, 41, { kind: 'category', category: 'Education' }, 'category'),
  rec('tinydesk001', 9.5, 2, { kind: 'neighbour', name: 'Ines Halloran', similarity: 77, rating: 10 }, 'similar_users'),
  rec('neuralnet01', 9.3, 18, { kind: 'channel', channel: '3Blue1Brown' }, 'channel'),
  rec('foodlabeggs', 8.6, 9, { kind: 'neighbour', name: 'Maya Chen', similarity: 71, rating: 9 }, 'similar_users'),
  rec('linegoesup1', 9.0, 23, { kind: 'community' }, 'popular'),
  rec('synchroniz1', 8.8, 15, { kind: 'category', category: 'Education' }, 'category'),
  rec('khruangbin1', 9.2, 4, { kind: 'neighbour', name: 'Theo Lindqvist', similarity: 68, rating: 10 }, 'similar_users'),
  rec('planesfast1', 8.4, 11, { kind: 'community' }, 'popular'),
  rec('arrivalsp01', 8.7, 6, { kind: 'neighbour', name: 'Sam Okafor', similarity: 82, rating: 8 }, 'similar_users'),
  rec('artofcode01', 8.9, 7, { kind: 'community' }, 'popular'),
  rec('catstables1', 7.9, 12, { kind: 'community' }, 'popular'),
];

const MINE = [
  ['mine0000001', 'Edgar Wright — How to Do Visual Comedy', 'Every Frame a Painting', 9, '2026-11-05T19:10:00Z'],
  ['mine0000002', 'The Essence of Calculus', '3Blue1Brown', 9, '2026-11-04T21:00:00Z'],
  ['mine0000003', 'Tyler, The Creator: Tiny Desk Concert', 'NPR Music', 8, '2026-11-02T18:30:00Z'],
  ['mine0000004', 'How to Make the Perfect French Omelette', 'J. Kenji López-Alt', 7, '2026-10-30T12:00:00Z'],
  ['mine0000005', 'Satoshi Kon — Editing Space & Time', 'Every Frame a Painting', 10, '2026-10-28T22:15:00Z'],
  ['mine0000006', 'What Is Dust?', 'Kurzgesagt – In a Nutshell', 8, '2026-10-26T20:00:00Z'],
  ['mine0000007', 'The Bizarre Behavior of Rotating Bodies', 'Veritasium', 9, '2026-10-21T17:45:00Z'],
  ['mine0000008', 'Hiatus Kaiyote — Full Performance (Live on KEXP)', 'KEXP', 9, '2026-10-19T23:05:00Z'],
  ['mine0000009', 'Why Container Ships Are So Big', 'Wendover Productions', 6, '2026-10-15T13:20:00Z'],
  ['mine0000010', 'Parasite — Symbolism & Meaning', 'Lessons from the Screenplay', 8, '2026-10-12T21:40:00Z'],
  ['mine0000011', 'The Unreasonable Effectiveness of Spreadsheets', 'NDC Conferences', 7, '2026-10-09T10:00:00Z'],
  ['mine0000012', 'Jackie Chan — How to Do Action Comedy', 'Every Frame a Painting', 10, '2026-10-03T19:00:00Z'],
  ['mine0000013', 'A Day at the Bottom of the Ocean', 'BBC Earth', 8, '2026-09-28T20:30:00Z'],
  ['mine0000014', 'Exponential Growth and Epidemics', '3Blue1Brown', 9, '2026-09-21T16:00:00Z'],
];
// Publish dates and lengths for the poll's "your 8s and above from 2026" (sample data).
const MINE_DETAILS = {
  mine0000001: ['2026-03-02', 'PT8M23S'], mine0000002: ['2026-04-28', 'PT17M5S'], mine0000003: ['2026-06-14', 'PT24M20S'],
  mine0000005: ['2026-05-11', 'PT9M45S'], mine0000007: ['2026-08-19', 'PT14M47S'], mine0000008: ['2026-02-07', 'PT27M2S'],
  mine0000012: ['2026-09-30', 'PT9M23S'], mine0000014: ['2026-10-02', 'PT23M1S'],
};
const MY_RATINGS = (n, extra = []) => [...MINE.slice(0, n), ...extra].map(([id, title, channel, score, ratedAt]) => ({
  videoId: id, score, ratedAt,
  video: { title, channel, thumbnail: null, category: null, publishedAt: MINE_DETAILS[id]?.[0] || '2019-01-01', duration: MINE_DETAILS[id]?.[1] || 'PT12M0S' },
}));

const HISTORY = [
  ['hist0000001', 'How a Motorcycle Engine Works', 'Animagraffs', 6],
  ['hist0000002', 'Restoring a Japanese Stone Garden', 'Garden Diaries', 4],
  ['hist0000003', 'A Year in a Wildflower Meadow', 'BBC Earth', 3],
  ['hist0000004', 'Rebuilding a 1972 Honda CB350', 'Restoration Garage', 3],
  ['hist0000005', 'Coffee Brewing Ratios, Explained', 'James Hoffmann', 2],
  ['hist0000006', 'Roger Deakins on Lighting a Scene', 'Team Deakins', 2],
  ['hist0000007', 'The Deepest Image of the Universe', 'PBS Space Time', 1],
  ['hist0000008', 'Life Aboard the Space Station', 'NASA', 1],
];
const historyStore = () => HISTORY.map(([id, title, channel, count], i) => ({
  id, title, channel, watchCount: count, watchedAt: new Date(Date.now() - (i + 1) * 86400000).toISOString(), description: '',
}));

const hoursAgo = (h) => new Date(Date.now() - h * 3600000).toISOString();
const FEED = [
  { id: 'a1', type: 'rating', user: { id: 'u-sam', name: 'Sam Okafor' }, videoId: 'kurosawa001', data: { score: 9, title: V.kurosawa001[0] }, createdAt: hoursAgo(2) },
  { id: 'a2', type: 'rating', user: { id: 'u-ines', name: 'Ines Halloran' }, videoId: 'tinydesk001', data: { score: 10, title: V.tinydesk001[0] }, createdAt: hoursAgo(5) },
  { id: 'a3', type: 'rating', user: { id: 'u-maya', name: 'Maya Chen' }, videoId: 'foodlabeggs', data: { score: 8, title: V.foodlabeggs[0] }, createdAt: hoursAgo(26) },
  { id: 'a4', type: 'rating', user: { id: 'u-theo', name: 'Theo Lindqvist' }, videoId: 'khruangbin1', data: { score: 10, title: V.khruangbin1[0] }, createdAt: hoursAgo(51) },
  { id: 'a5', type: 'rating', user: { id: 'u-sam', name: 'Sam Okafor' }, videoId: 'friendpix01', data: { score: 9, title: V.friendpix01[0] }, createdAt: hoursAgo(3) },
  { id: 'a6', type: 'rating', user: { id: 'u-ines', name: 'Ines Halloran' }, videoId: 'friendpaak1', data: { score: 10, title: V.friendpaak1[0] }, createdAt: hoursAgo(9) },
  { id: 'a7', type: 'rating', user: { id: 'u-theo', name: 'Theo Lindqvist' }, videoId: 'friendsr711', data: { score: 8, title: V.friendsr711[0] }, createdAt: hoursAgo(30) },
  { id: 'a8', type: 'rating', user: { id: 'u-maya', name: 'Maya Chen' }, videoId: 'friendbread', data: { score: 9, title: V.friendbread[0] }, createdAt: hoursAgo(55) },
];

const COMMUNITY = {
  picks: [
    { video: { id: 'comm0000001', title: 'Why Rockets Are So Loud', channel: 'Real Engineering' }, avgRating: 9.2, ratingCount: 31 },
    { video: { id: 'comm0000002', title: 'The Colour of the Inside of Your Eye', channel: 'Vsauce' }, avgRating: 9.1, ratingCount: 27 },
    { video: { id: 'comm0000003', title: 'The Secret Life of a Ship’s Cat', channel: 'Tom Scott' }, avgRating: 9.0, ratingCount: 19 },
    { video: { id: 'comm0000004', title: 'How We Mapped the Far Side of the Moon', channel: 'Scott Manley' }, avgRating: 8.9, ratingCount: 22 },
    { video: { id: 'comm0000005', title: 'Seeing Cells Divide in Real Time', channel: 'Journey to the Microcosmos' }, avgRating: 8.9, ratingCount: 14 },
    { video: { id: 'comm0000006', title: 'The Bricklayer’s Guide to Arches', channel: 'Stuff Made Here' }, avgRating: 8.8, ratingCount: 12 },
  ],
};

const SAM = {
  id: 'u-sam', viewerId: 'u-me', name: 'Sam Okafor', avatar: null,
  bio: 'Film essays, long documentaries, and anything about how things are made.',
  favourites: [
    { id: 'mine0000005', title: 'Satoshi Kon — Editing Space & Time', channel: 'Every Frame a Painting' },
    { id: 'linegoesup1', title: 'Line Goes Up — The Problem With NFTs', channel: 'Folding Ideas' },
    { id: 'theegg00001', title: 'The Egg — A Short Story', channel: 'Kurzgesagt – In a Nutshell' },
    { id: 'khruangbin1', title: 'Khruangbin — Full Performance (Live on KEXP)', channel: 'KEXP' },
  ],
  ratings: [
    ['kurosawa001', 9], ['mine0000001', 9], ['mine0000002', 8], ['mine0000005', 10], ['mine0000007', 9], ['mine0000012', 9],
    ['mine0000014', 8], ['linegoesup1', 10], ['arrivalsp01', 8], ['planesfast1', 7], ['theegg00001', 9], ['catstables1', 6],
    ['khruangbin1', 9], ['synchroniz1', 8], ['mine0000009', 5], ['artofcode01', 8],
  ].map(([id, score], i) => ({ id: `r${i}`, videoId: id, score, videoTitle: video(id).title, videoChannel: video(id).channel })),
  followerCount: 3,
  followingCount: 2,
  isFollowing: true,
  bothSaved: [
    { id: 'friendpix01', title: 'How Pixar Writes a Story', channel: 'Lessons from the Screenplay' },
    { id: 'saved000005', title: 'In Search of a Flat Earth', channel: 'Folding Ideas' },
    { id: 'saved000001', title: 'Bob Ross - Island in the Wilderness (Season 29 Episode 1)', channel: 'Bob Ross' },
  ],
};

const PEOPLE = [
  { id: 'u-sam', name: 'Sam Okafor', avatar: null, bio: 'Film essays, long documentaries, and anything about how things are made.', totalRatings: 212 },
  { id: 'u-ines', name: 'Ines Halloran', avatar: null, bio: 'Tiny Desk completist.', totalRatings: 148 },
  { id: 'u-maya', name: 'Maya Chen', avatar: null, bio: null, totalRatings: 63 },
  { id: 'u-theo', name: 'Theo Lindqvist', avatar: null, bio: 'Live sessions and slow TV.', totalRatings: 97 },
];

const STATS = { averageRating: 9.1, totalRatings: 37, ratingDistribution: { 10: 12, 9: 14, 8: 7, 7: 3, 6: 1 } };

const daysAgo = (d) => new Date(Date.now() - d * 86400000 - 3 * 3600000).toISOString();

// Saved: [id, title, channel, duration, saved days ago, moods, friends who saved it, members' smoothed score]
const SAVED = [
  ['friendpix01', 'How Pixar Writes a Story', 'Lessons from the Screenplay', 'PT17M4S', 1, ['thought-provoking'], ['Sam Okafor'], 9.1],
  ['friendsr711', 'The Engineering of the SR-71 Blackbird', 'Real Engineering', 'PT21M9S', 2, ['mind-blowing'], ['Theo Lindqvist'], 8.8],
  ['comm0000001', 'Why Rockets Are So Loud', 'Real Engineering', 'PT12M18S', 3, ['mind-blowing'], [], 9.0],
  ['saved000001', 'Bob Ross - Island in the Wilderness (Season 29 Episode 1)', 'Bob Ross', 'PT26M47S', 4, ['calming', 'cosy'], ['Ines Halloran'], 8.6],
  ['saved000002', 'Primitive Technology: Tiled Roof Hut', 'Primitive Technology', 'PT11M2S', 6, ['satisfying', 'calming'], [], 8.7],
  ['saved000003', 'Japanese Breakfast: Tiny Desk Concert', 'NPR Music', 'PT16M2S', 8, ['cosy', 'moving'], ['Ines Halloran', 'Maya Chen'], 8.4],
  ['saved000004', 'Who’s Afraid of Modern Art?', 'Jacob Geller', 'PT28M14S', 9, ['thought-provoking'], [], 8.9],
  ['saved000005', 'In Search of a Flat Earth', 'Folding Ideas', 'PT37M23S', 12, ['funny', 'thought-provoking'], ['Sam Okafor'], 8.8],
  ['saved000006', 'Disney’s FastPass: A Complicated History', 'Defunctland', 'PT1H49M45S', 15, ['nostalgic', 'funny'], [], 9.2],
  ['saved000007', 'The Marvel Symphonic Universe', 'Every Frame a Painting', 'PT13M15S', 18, [], [], 8.5],
  ['saved000008', 'Fred again.. | Boiler Room London', 'Boiler Room', 'PT1H0M31S', 21, ['intense'], ['Theo Lindqvist'], 8.3],
  ['catstables1', 'Why Cats Push Things Off Tables', 'SciShow', 'PT4M58S', 25, ['funny'], [], 7.6],
];
const seconds = (iso) => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso); return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0); };
const MOOD_WORDS = { calming: 'calming', cosy: 'cosy', satisfying: 'satisfying', funny: 'funny', nostalgic: 'nostalgic', moving: 'moving', 'thought-provoking': 'thought-provoking', 'mind-blowing': 'mind-blowing', adventurous: 'adventurous', intense: 'intense', eerie: 'eerie', 'slow-burn': 'slow burn' };
const moodLineOf = (moods) => (moods.length === 0 ? null : moods.length === 1 ? `Mostly ${MOOD_WORDS[moods[0]]}` : `${MOOD_WORDS[moods[0]][0].toUpperCase()}${MOOD_WORDS[moods[0]].slice(1)} and ${MOOD_WORDS[moods[1]]}`);
const SAVED_ITEMS = SAVED.map(([id, title, channel, duration, d, moods, friends, likely]) => ({
  id, title, channel, duration, seconds: seconds(duration), publishedAt: '2026-01-01', savedAt: daysAgo(d), source: 'card',
  moods: moods.map((m, i) => ({ mood: m, share: i ? 0.38 : 0.64 })), moodLine: moodLineOf(moods), likely, friends,
}));
for (const [id, title, channel, duration] of SAVED) if (!V[id]) V[id] = [title, channel, null, duration, '2026-03-01'];

// Your year (sample data).
const YEAR = {
  year: 2026,
  count: 86,
  average: 7.4,
  distribution: { 2: 1, 3: 3, 4: 4, 5: 7, 6: 11, 7: 17, 8: 20, 9: 14, 10: 9 },
  type: { key: 'full-range', name: 'The full range', line: 'You used the whole scale, one to ten. Your 10s mean something.' },
  top: [
    { videoId: 'mine0000005', title: 'Satoshi Kon — Editing Space & Time', channel: 'Every Frame a Painting', score: 10 },
    { videoId: 'mine0000012', title: 'Jackie Chan — How to Do Action Comedy', channel: 'Every Frame a Painting', score: 10 },
    { videoId: 'mine0000008', title: 'Hiatus Kaiyote — Full Performance (Live on KEXP)', channel: 'KEXP', score: 10 },
  ],
  hotTake: { videoId: 'mine0000009', title: 'Why Container Ships Are So Big', yours: 3, theirs: 8.1, count: 12, gap: -5.1 },
  early: [{ videoId: 'mine0000014', title: 'Exponential Growth and Epidemics', yours: 9, after: 14, average: 8.6 }],
  channel: { channel: 'Every Frame a Painting', count: 6, average: 9.2 },
  month: { month: 9, count: 19 },
  mood: { mood: 'thought-provoking', count: 11 },
  twin: { id: 'u-sam', name: 'Sam Okafor', avatar: null, match: 82, common: 23 },
  nominations: 5,
};

// The poll. Real videos with sample dates, so the layouts can be judged.
const POLL = {
  slug: '2026', title: 'The best of YouTube in 2026', year: 2026,
  opensAt: '2026-12-01T00:00:00Z', votingAt: '2027-02-01T00:00:00Z', closesAt: '2027-03-01T00:00:00Z', publishedAt: '2027-03-08T12:00:00Z',
  eligibleFrom: '2026-01-01T00:00:00Z', eligibleUntil: '2027-01-01T00:00:00Z',
  rules: { nominationsPerCategory: 3, nominationsToBallot: 2, minAccountDays: 7, minRatings: 10, priorWeight: 5, minCountedRatings: 5, runnersUp: 4 },
};
const CATS = [
  ['video-essay', 'Video essay', 'The one that changed your mind, or started an argument at dinner.', null],
  ['live-performance', 'Live performance', 'A set you’ve rewatched more times than you’d admit.', null],
  ['music-video', 'Music video', 'When the video made you hear the song differently.', null],
  ['explainer', 'Explainer', 'The one that finally made something click.', null],
  ['documentary', 'Documentary and long-form', 'Long, and you never once checked how long.', null],
  ['comedy', 'Comedy', 'Made you laugh out loud somewhere you shouldn’t have.', null],
  ['short', 'Short', 'Under ten minutes, and it still stays with you.', 599],
];
const NV = {
  essay000001: ['Who’s Afraid of Modern Art?', 'Jacob Geller', 'PT28M14S'],
  essay000002: ['In Search of a Flat Earth', 'Folding Ideas', 'PT37M23S'],
  essay000003: ['The Marvel Symphonic Universe', 'Every Frame a Painting', 'PT13M15S'],
  essay000004: ['The Spielberg Oner', 'Every Frame a Painting', 'PT5M49S'],
  khruangbin1: ['Khruangbin — Full Performance (Live on KEXP)', 'KEXP', 'PT25M3S'],
  tinydesk001: ['Mac Miller: Tiny Desk Concert', 'NPR Music', 'PT16M2S'],
  friendpaak1: ['Anderson .Paak & The Free Nationals: Tiny Desk Concert', 'NPR Music', 'PT15M51S'],
  boiler00001: ['Fred again.. | Boiler Room London', 'Boiler Room', 'PT1H0M31S'],
  neuralnet01: ['But what is a neural network?', '3Blue1Brown', 'PT18M40S'],
  synchroniz1: ['The Surprising Secret of Synchronization', 'Veritasium', 'PT20M57S'],
  planesfast1: ['Why Planes Don’t Fly Faster', 'Wendover Productions', 'PT14M2S'],
  fastpass001: ['Disney’s FastPass: A Complicated History', 'Defunctland', 'PT1H49M45S'],
  linegoesup1: ['Line Goes Up — The Problem With NFTs', 'Folding Ideas', 'PT2H18M17S'],
  plagiarism1: ['Plagiarism and You(Tube)', 'hbomberguy', 'PT3H50M15S'],
  theegg00001: ['The Egg — A Short Story', 'Kurzgesagt – In a Nutshell', 'PT7M54S'],
  catstables1: ['Why Cats Push Things Off Tables', 'SciShow', 'PT4M58S'],
  dust0000001: ['What Is Dust?', 'Kurzgesagt – In a Nutshell', 'PT6M41S'],
  musicvid001: ['Ottilie Marsh — Saltwater (Official Video)', 'Ottilie Marsh', 'PT4M12S'],
  musicvid002: ['The Quiet Arcade — Lanterns', 'The Quiet Arcade', 'PT3M48S'],
  musicvid003: ['Kofi Brandt — Night Bus Home (Official Video)', 'Kofi Brandt', 'PT5M2S'],
  comedysk001: ['The Group Project, Every Single Time', 'Sunday Shift', 'PT6M20S'],
  comedysk002: ['Stand-up: My Nan Has a Podcast', 'Ree Okafor', 'PT11M45S'],
};
for (const [id, [title, channel, duration]] of Object.entries(NV)) if (!V[id]) V[id] = [title, channel, null, duration, '2026-06-01'];
const nominee = (id, extra = {}) => ({ videoId: id, title: NV[id][0], channel: NV[id][1], duration: NV[id][2], publishedAt: '2026-06-01T00:00:00Z', available: true, ...extra });
const ballot = (id) => nominee(id, {});
const NOMINATIONS = {
  'video-essay': { mine: [nominee('essay000001', { status: 'ballot' })], entries: [nominee('essay000002', { status: 'needs', needs: 1 }), nominee('essay000004', { status: 'needs', needs: 2 }), nominee('essay000003', { status: 'ballot' })] },
  'live-performance': { mine: [nominee('khruangbin1', { status: 'ballot' }), nominee('tinydesk001', { status: 'needs', needs: 1 })], entries: [nominee('boiler00001', { status: 'needs', needs: 1 }), nominee('friendpaak1', { status: 'ballot' })] },
  explainer: { mine: [], entries: [nominee('synchroniz1', { status: 'needs', needs: 1 }), nominee('planesfast1', { status: 'needs', needs: 2 }), nominee('neuralnet01', { status: 'ballot' })] },
  documentary: { mine: [nominee('fastpass001', { status: 'ballot' })], entries: [nominee('plagiarism1', { status: 'needs', needs: 1 }), nominee('linegoesup1', { status: 'elsewhere', elsewhere: 'Video essay' })] },
  'music-video': { mine: [nominee('musicvid001', { status: 'needs', needs: 1 })], entries: [nominee('musicvid002', { status: 'ballot' }), nominee('musicvid003', { status: 'needs', needs: 1 })] },
  comedy: { mine: [], entries: [nominee('comedysk001', { status: 'ballot' }), nominee('comedysk002', { status: 'needs', needs: 1 })] },
  short: { mine: [], entries: [nominee('catstables1', { status: 'needs', needs: 1 }), nominee('theegg00001', { status: 'ballot' })] },
};
const BALLOT = {
  'video-essay': ['essay000002', 'essay000001', 'linegoesup1', 'essay000003'],
  'live-performance': ['friendpaak1', 'boiler00001', 'khruangbin1', 'tinydesk001'],
  explainer: ['synchroniz1', 'neuralnet01', 'planesfast1'],
  documentary: ['plagiarism1', 'fastpass001'],
  'music-video': ['musicvid002', 'musicvid001', 'musicvid003'],
  comedy: ['comedysk001', 'comedysk002'],
  short: ['dust0000001', 'theegg00001', 'catstables1'],
};
// Ballot videos the sample member has rated (the strip shows them).
const VOTED = [
  ['essay000001', NV.essay000001[0], NV.essay000001[1], 9, '2027-02-05T20:00:00Z'],
  ['khruangbin1', NV.khruangbin1[0], NV.khruangbin1[1], 10, '2027-02-06T21:00:00Z'],
  ['tinydesk001', NV.tinydesk001[0], NV.tinydesk001[1], 8, '2027-02-06T21:30:00Z'],
  ['neuralnet01', NV.neuralnet01[0], NV.neuralnet01[1], 9, '2027-02-08T19:00:00Z'],
];
const ADMIN_EXTRA = (e, i) => ({ entryId: `entry-${e.videoId}`, removed: false, nominations: 2 + (i % 3), counted: 1 + (i % 3), flagged: e.videoId === 'boiler00001' });
const pollView = (phase, { signedIn = true, admin = false, fullMine = false } = {}) => ({
  poll: { ...POLL, phase },
  admin,
  standing: signedIn ? { ratingCount: 14, counts: true, tooNew: false, ratingsNeeded: 0, countsFrom: '2026-10-01T00:00:00Z' } : null,
  categories: CATS.map(([slug, title, blurb, maxSeconds]) => {
    const entries = phase === 'upcoming' ? [] : phase === 'nominations' ? NOMINATIONS[slug].entries : BALLOT[slug].map(ballot);
    return {
      slug, title, blurb, maxSeconds, minSeconds: null,
      mine: phase === 'nominations' && signedIn ? (fullMine && !NOMINATIONS[slug].mine.length ? NOMINATIONS[slug].entries.slice(0, 1) : NOMINATIONS[slug].mine) : [],
      entries: admin ? entries.map((e, i) => ({ ...e, ...ADMIN_EXTRA(e, i) })) : entries,
    };
  }),
});
const RESULTS = {
  poll: { ...POLL, phase: 'results' }, ready: true, preview: false, countedRatings: 1284,
  categories: [
    ['video-essay', [['essay000002', 9.3, 61], ['essay000001', 9.1, 48], ['linegoesup1', 9.0, 77], ['essay000003', 8.7, 39]]],
    ['live-performance', [['khruangbin1', 9.4, 52], ['friendpaak1', 9.2, 66], ['boiler00001', 8.9, 31], ['tinydesk001', 8.8, 44]]],
    ['explainer', [['neuralnet01', 9.5, 83], ['synchroniz1', 9.0, 58], ['planesfast1', 8.4, 29]]],
    ['music-video', [['musicvid002', 9.1, 34], ['musicvid001', 8.9, 27], ['musicvid003', 8.5, 19]]],
    ['documentary', [['fastpass001', 9.2, 47], ['plagiarism1', 9.1, 55]]],
    ['comedy', [['comedysk001', 8.8, 41], ['comedysk002', 8.6, 23]]],
    ['short', [['theegg00001', 9.0, 72], ['dust0000001', 8.6, 25], ['catstables1', 7.9, 21]]],
  ].map(([slug, rows]) => {
    const [, title, blurb] = CATS.find((c) => c[0] === slug);
    const ranked = rows.map(([id, score, count], i) => ({ rank: i + 1, videoId: id, title: NV[id][0], channel: NV[id][1], duration: NV[id][2], publishedAt: '2026-06-01T00:00:00Z', available: true, score, count }));
    return { slug, title, blurb, winner: ranked[0], runnersUp: ranked.slice(1), unranked: 0 };
  }),
};

const SEARCH = {
  videos: ['kurosawa001', 'arrivalsp01', 'linegoesup1', 'mine0000005', 'mine0000012', 'mine0000010'].map((id, i) => ({
    ...video(id), publishedAt: ['2015-03-20', '2017-02-08', '2022-01-21', '2016-06-29', '2014-12-02', '2019-11-25'][i],
  })),
};

// ---------- Your five, lists, admin ----------
const mineTitle = (id) => MINE.find((m) => m[0] === id) || [id, 'A video', 'A channel', 8];
const FIVE_ME = {
  owner: { id: 'u-me', name: 'Alex Moreau', publicProfile: true },
  mine: true,
  videos: [
    ['mine0000005', 'The one that made me love editing.'],
    ['mine0000012', null],
    ['mine0000008', 'Turn it up. Then up again.'],
    ['mine0000002', null],
    ['mine0000013', 'Watch it in the dark.'],
  ].map(([id, note], i) => { const m = mineTitle(id); return { position: i + 1, videoId: id, title: m[1], channel: m[2], duration: 'PT12M0S', available: true, note, score: m[3] }; }),
  creators: [
    ['mine0000001', 'Every Frame a Painting', 'UCjFqcJQXGZ6T6sxyFB-5i6A', 'Still the best teacher of film I’ve had.'],
    ['mine0000002', '3Blue1Brown', 'UCYO_jab_esuFRV4b17AJtAw', null],
    ['mine0000008', 'KEXP', 'UC3I2GFN_F8WudD_2jUZbojA', null],
    ['mine0000006', 'Kurzgesagt – In a Nutshell', 'UCsXVk37bltHxD1rDPwtNM8Q', null],
    ['mine0000010', 'Lessons from the Screenplay', 'UCErSSa3CaP_GJxmFpdjG9Jw', null],
  ].map(([videoId, name, channelId, note], i) => ({ position: i + 1, videoId, channelId, name, note })),
};
const FIVE_SAM = {
  ...FIVE_ME,
  owner: { id: 'u-sam', name: 'Sam Okafor', publicProfile: true },
  mine: false,
  videos: FIVE_ME.videos.slice().reverse().map((v, i) => ({ ...v, position: i + 1, note: i === 0 ? 'I think about this one every week.' : null })),
};
const FIVE_CANDIDATES = {
  videos: MINE.map(([videoId, title, channel, score]) => ({ videoId, title, channel, duration: 'PT12M0S', score })).sort((a, b) => b.score - a.score),
  creators: [
    { key: 'UCjFqcJQXGZ6T6sxyFB-5i6A', name: 'Every Frame a Painting', videoId: 'mine0000005', channelId: 'UCjFqcJQXGZ6T6sxyFB-5i6A', count: 3, average: 9.7 },
    { key: 'UCYO_jab_esuFRV4b17AJtAw', name: '3Blue1Brown', videoId: 'mine0000002', channelId: 'UCYO_jab_esuFRV4b17AJtAw', count: 2, average: 9 },
    { key: 'name:kexp', name: 'KEXP', videoId: 'mine0000008', channelId: null, count: 1, average: 9 },
  ],
};
const LIST_RAINY = (mine) => ({
  id: 'list-rainy',
  title: 'For a rainy Sunday',
  description: 'Long, warm and in no hurry. Put the kettle on first.',
  isPublic: true,
  hidden: false,
  owner: { id: mine ? 'u-me' : 'u-sam', name: mine ? 'Alex Moreau' : 'Sam Okafor' },
  mine,
  admin: false,
  saved: false,
  saveCount: 4,
  items: [
    ['saved000001', 'Still the most calming half hour on the internet.'],
    ['saved000003', null],
    ['saved000006', 'Two hours that feel like twenty minutes.'],
    ['saved000002', null],
    ['mine0000013', 'Best with the lights off.'],
  ].map(([id, note], i) => { const v = video(id); return { position: i + 1, videoId: id, note, title: v.title, channel: v.channel, duration: V[id] ? V[id][3] : 'PT12M0S', available: true }; }),
  totalSeconds: 4 * 3600 + 12 * 60,
  updatedAt: '2026-11-30T20:00:00Z',
});
const LIST_TIER = (mine) => ({
  ...LIST_RAINY(mine),
  id: 'list-tier',
  title: 'Video essays everyone should watch once',
  description: 'S to D. At least two of these will start a fight.',
  layout: 'tiers',
  saveCount: 31,
  items: [
    ['saved000001', 'S', 'The one I send to everyone.'],
    ['saved000006', 'S', null],
    ['saved000003', 'A', 'Would be S if it were half the length.'],
    ['saved000002', 'A', null],
    ['mine0000013', 'B', null],
    ['saved000004', 'C', 'Fun. That’s it. That’s the review.'],
    ['saved000005', 'D', 'Brilliant. Never again.'],
    ['saved000007', mine ? null : 'B', null],
  ].map(([id, tier, note], i) => { const v = video(id); return { position: i + 1, videoId: id, tier, note, title: v.title, channel: v.channel, duration: V[id] ? V[id][3] : 'PT12M0S', available: true }; }),
});
const MY_LISTS = {
  lists: [
    { id: 'list-rainy', title: 'For a rainy Sunday', isPublic: true, count: 5, saves: 4, updatedAt: '2026-11-30T20:00:00Z', has: true },
    { id: 'list-teach', title: 'Explainers that made me cry', isPublic: true, count: 9, saves: 0, updatedAt: '2026-11-22T20:00:00Z', has: false },
    { id: 'list-dad', title: 'To send my dad', isPublic: false, count: 3, saves: 0, updatedAt: '2026-11-12T20:00:00Z', has: false },
    { id: 'list-tier', title: 'Video essays everyone should watch once', isPublic: true, tiers: true, count: 8, saves: 31, updatedAt: '2026-11-10T20:00:00Z', has: false },
  ],
  saved: [{ id: 'list-tiny', title: 'Tiny Desks, ranked', count: 20, by: 'Ines Halloran', updatedAt: '2026-11-28T20:00:00Z' }],
};
// The starter shelf, with the real ids so the order and kinds are the real ones.
const STARTERS = [
  ['dQw4w9WgXcQ', 'Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)', 'Rick Astley'],
  ['_OBlgSz8sSM', 'Charlie bit my finger - again !', 'HDCYT'],
  ['h6fcK_fRYaI', 'The Egg - A Short Story', 'Kurzgesagt – In a Nutshell'],
  ['Dd7FixvoKBw', 'Substitute Teacher - Key & Peele', 'Comedy Central'],
  ['0e3GPea1Tyg', '$456,000 Squid Game In Real Life!', 'MrBeast'],
  ['9bZkp7q19f0', 'PSY - GANGNAM STYLE(강남스타일) M/V', 'officialpsy'],
  ['jNQXAC9IVRw', 'Me at the zoo', 'jawed'],
  ['kNw8V_Fkw28', 'Hair Love | Oscar®-Winning Short Film', 'Sony Pictures Animation'],
  ['xuCn8ux2gbs', 'history of the entire world, i guess', 'bill wurtz'],
  ['U9DyHthJ6LA', 'Gordon Ramsay Savagely Critiques Spicy Wings | Hot Ones', 'First We Feast'],
  ['xoxhDk-hwuo', 'Glitter Bomb 1.0 vs. Porch Pirates', 'Mark Rober'],
  ['OPf0YbXqDm0', 'Mark Ronson - Uptown Funk ft. Bruno Mars', 'MarkRonsonVEVO'],
].map(([id, title, channel]) => ({ id, title, channel }));
const ADMIN_OVERVIEW = {
  setup: { sharedLimits: { state: 'working', via: 'KV_REST_API_*', ms: 21 }, turnstile: { state: 'working' }, host: 'example.com', cron: true, siteUrl: 'https://example.com' },
  emails: { missing: [], counts: { poll: 31, picks: 44, sentWeek: 58 } },
  joined30: 87,
  steps: {
    started: '2026-12-31',
    bySource: [
      { source: 'instagram', came: 412, rated: 171, five: 88, signin: 41, joined: 19 },
      { source: 'tiktok', came: 365, rated: 120, five: 51, signin: 30, joined: 9 },
      { source: 'friend', came: 96, rated: 74, five: 58, signin: 33, joined: 28 },
      { source: 'facebook', came: 40, rated: 9, five: 3, signin: 1, joined: 0 },
      { source: 'direct', came: 38, rated: 11, five: 6, signin: 4, joined: 3 },
    ],
    inapp: 52,
    rooms: { sent: 64, visited: 96, matched: 61, returned: 37 },
  },
  firstWeeks: { joined: 87, rated: 66, unlocked: 49, settled: 52, cameBack: 17 },
  byCampaign: [{ campaign: 'tier', count: 14 }, { campaign: 'pairings', count: 9 }, { campaign: 'skit', count: 4 }],
  totals: { members: 412, ratingsWeek: 1936, fives: 58, lists: 74, nominations: 233 },
  bySource: [['tiktok', 31], ['card', 19], ['instagram', 14], ['untagged', 11], ['bluesky', 7], ['print', 3], ['reddit', 2]].map(([source, count]) => ({ source, count })),
  byDay: Array.from({ length: 14 }, (_, i) => ({ day: new Date(Date.UTC(2026, 10, 18 + i)).toISOString().slice(0, 10), count: [1, 0, 2, 3, 2, 4, 3, 6, 5, 9, 7, 12, 10, 8][i] })),
};

// ---------- routing ----------
async function wire(context, { yearEmpty = false, fullMine = false, signedIn = true, ratedCount = 14, locked = false, phase = 'upcoming', sealed = false, voted = false, savedEmpty = false, admin = false, fiveEmpty = false, listMine = true, shelfEmpty = false, emails = false }) {
  if (signedIn) {
    const token = { name: 'Alex Moreau', email: 'alex@example.com', sub: 'g-me', uid: 'u-me' };
    await context.addCookies([{ name: 'next-auth.session-token', value: await encode({ token, secret: SECRET }), url: BASE }]);
  }
  const SESSION = signedIn ? { user: { name: 'Alex Moreau', email: 'alex@example.com', image: null }, expires: '2099-01-01T00:00:00.000Z' } : {};
  // Registered first: Playwright gives later routes priority, so the specific
  // stubs below override this catch-all block.
  await context.route(/^https:\/\/(?!localhost)[^/]*(youtube|google)/, (route) => route.abort());
  await context.route('https://i.ytimg.com/**', async (route) => {
    const m = /\/vi\/([^/]+)\//.exec(route.request().url());
    const id = m ? m[1] : 'x';
    if (SRC) {
      const file = path.join(SRC, imgFor(id));
      if (fs.existsSync(file)) {
        return route.fulfill({ status: 200, contentType: file.endsWith('.png') ? 'image/png' : 'image/jpeg', body: fs.readFileSync(file) });
      }
    }
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: placeholder(id) });
  });
  await context.route('https://www.youtube.com/iframe_api', (route) => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: `window.YT={PlayerState:{ENDED:0,PLAYING:1},Player:function(el,o){el.style.cssText='position:absolute;inset:0;background:#000 url(https://i.ytimg.com/vi/'+o.videoId+'/maxresdefault.jpg) center/cover';var b=document.createElement('div');b.style.cssText='position:absolute;left:50%;top:50%;width:68px;height:48px;margin:-24px 0 0 -34px;border-radius:12px;background:rgba(15,15,15,.78)';var t=document.createElement('div');t.style.cssText='position:absolute;left:28px;top:14px;border-style:solid;border-width:10px 0 10px 16px;border-color:transparent transparent transparent #fff';b.appendChild(t);el.appendChild(b);this.destroy=function(){};}};if(window.onYouTubeIframeAPIReady)window.onYouTubeIframeAPIReady();`,
  }));
  await context.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname;
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === '/api/auth/session') return json(SESSION);
    if (p.startsWith('/api/auth/')) return json({});
    if (p === '/api/my-ratings') return json(MY_RATINGS(ratedCount, voted ? VOTED : []));
    if (p === '/api/saved') {
      if (url.searchParams.get('ids')) return json({ ids: savedEmpty ? [] : SAVED_ITEMS.map((v) => ({ videoId: v.id, savedAt: v.savedAt })) });
      if (route.request().method() === 'GET') return json({ items: savedEmpty ? [] : SAVED_ITEMS });
      return json({ saved: true });
    }
    if (p === '/api/moods') return json({ myMoods: ['funny'], moods: [{ mood: 'funny', share: 0.71, count: 12 }], moodLine: 'Mostly funny' });
    if (p === '/api/human') return json({ ok: true, skipped: true });
    if (p === '/api/year') return json(yearEmpty ? { ...YEAR, count: 0, top: [], type: null, hotTake: null, early: [], channel: null, month: null, mood: null, twin: null } : YEAR);
    if (p === '/api/polls/2026') return json(pollView(phase, { signedIn, admin, fullMine }));
    if (p === '/api/polls/2026/nominate') return json(pollView('nominations'));
    if (p === '/api/polls/2026/results') return json(RESULTS);
    if (p === '/api/me') return json({ id: 'u-me-0001', name: 'Alex Moreau', avatar: null, bio: null, publicProfile: true });
    if (p === '/api/recommendations') return locked ? json({ error: 'Need at least 5 ratings', userRatingCount: ratedCount }, 400) : json({ recommendations: RECS });
    if (p === '/api/picks') return json({ ok: true });
    if (p === '/api/starters') return json(route.request().method() === 'POST' ? { saved: 5 } : { videos: shelfEmpty ? [] : STARTERS });
    if (p === '/api/community') return json(COMMUNITY);
    if (p === '/api/feed') return json(FEED);
    if (p === '/api/video-details') {
      const ids = JSON.parse(route.request().postData() || '{}').videoIds || [];
      return json({ videos: ids.map((id) => { const v = STARTERS.find((x) => x.id === id) || video(id); const d = V[id]; const m = MINE_DETAILS[id]; return { ...v, found: true, duration: m ? m[1] : d ? d[3] : 'PT9M12S', publishedAt: m ? m[0] : d ? d[4] : '2020-05-01', embeddable: true }; }) });
    }
    if (/^\/api\/video\/[^/]+\/stats$/.test(p)) {
      if (sealed) return json({ sealed: { poll: '2026', year: 2026, category: 'Video essay', until: POLL.publishedAt }, averageRating: null, totalRatings: null, ratingDistribution: {}, moods: [], moodLine: null, myMoods: [] });
      return json({ ...STATS, sealed: null, moods: [{ mood: 'funny', share: 0.71, count: 12 }], moodLine: 'Mostly funny', myMoods: ['funny'] });
    }
    if (p === '/api/favorites') return json([]);
    if (p === '/api/five') {
      if (route.request().method() === 'PUT') return json(FIVE_ME);
      const who = url.searchParams.get('user');
      if (who === 'u-sam') return json(FIVE_SAM);
      return signedIn ? json(fiveEmpty ? { ...FIVE_ME, videos: [], creators: [] } : FIVE_ME) : json({ error: 'Unauthorized' }, 401);
    }
    if (p === '/api/five/candidates') return json(FIVE_CANDIDATES);
    if (p === '/api/lists') {
      if (route.request().method() === 'POST') return json({ id: 'list-rainy' }, 201);
      if (url.searchParams.get('user') === 'u-sam') return json({ lists: MY_LISTS.lists.filter((l) => l.isPublic) });
      return json(MY_LISTS);
    }
    if (p === '/api/lists/list-tier') return json(LIST_TIER(listMine && signedIn));
    if (/^\/api\/lists\/[^/]+$/.test(p)) return json(LIST_RAINY(listMine && signedIn));
    if (/^\/api\/lists\/[^/]+\/save$/.test(p)) return json({ saved: true, saveCount: 5 });
    if (p === '/api/admin/overview') return json(ADMIN_OVERVIEW);
    if (/^\/api\/video\/[^/]+\/similar$/.test(p)) return json({ items: ['saved000004', 'saved000005', 'saved000007', 'mine0000003'].map((vid, i) => ({ ...video(vid), duration: 'PT14M0S', reason: i < 3 ? `${4 - i} people who loved this also loved it` : 'More from Every Frame a Painting' })) });
    if (p === '/api/email') {
      const on = route.request().method() === 'PUT' ? JSON.parse(route.request().postData() || '{}') : {};
      return json({ available: emails, poll: false, picks: false, ...on });
    }
    if (p === '/api/email/stop') return json({ ok: true });
    if (p === '/api/admin/emails') return json({ outcome: 'sent', problem: null });
    if (p === '/api/privacy') return json({ discoverable: true, publicProfile: true, showActivity: true, allowRecommendations: true });
    if (p === '/api/profile/u-sam') return json(SAM);
    if (p === '/api/profile/u-sam-0001') return json({ ...SAM, id: 'u-sam-0001', isFollowing: false });
    if (p === '/api/profile/me') return json({ ...SAM, id: 'u-me', name: 'Alex Moreau', bio: 'Mostly film essays and live music.', isFollowing: false, bothSaved: [], ratings: MY_RATINGS(14).map((r, i) => ({ id: `m${i}`, videoId: r.videoId, score: r.score, videoTitle: r.video.title, videoChannel: r.video.channel })) });
    if (p === '/api/following') return json(PEOPLE);
    if (p === '/api/followers') return json(PEOPLE.slice(0, 3));
    if (p === '/api/youtube/search') return json({ local: SEARCH.videos.slice(0, 2), videos: SEARCH.videos.slice(2) });
    if (p === '/api/users/search') return json(PEOPLE.map((x) => ({ ...x, isFollowing: x.id === 'u-sam' })));
    return json({});
  });
}

async function prime(context, { look = 'plain', theme = 'light', history = false, why = false, away = false, host = null, own = false }) {
  const programme = why ? { kurosawa001: { ...video('kurosawa001'), why: 'Sam Okafor, your 82% taste match, gave it a 9. Two others like you rated it highly too.' } } : null;
  const lastVisit = away ? Date.now() - 3 * 864e5 : null;
  // The front page and Today come in two looks; most scenarios are of the plain one.
  await context.addCookies([{ name: 'matinee_look', value: look, url: BASE }]);
  await context.addInitScript(({ theme, history, programme, lastVisit, host, sent }) => {
    try {
      if (lastVisit && !sessionStorage.getItem('primed-visit')) {
        localStorage.setItem('matinee:lastVisit', String(lastVisit));
        sessionStorage.setItem('primed-visit', '1');
      }
      if (sent) localStorage.setItem('matinee_sent', sent);
      if (host) localStorage.setItem('matinee_host', JSON.stringify({ id: host, at: Date.now() }));
      localStorage.setItem('ratings_migrated', 'true');
      localStorage.setItem('matinee_owner', 'alex@example.com');
      localStorage.setItem('theme', theme);
      localStorage.setItem('youtube_rating_videos', JSON.stringify(history || []));
      if (programme) sessionStorage.setItem('matinee:videos', JSON.stringify(programme));
    } catch (e) {}
  }, { theme, history: history ? historyStore() : null, programme, lastVisit, host, sent: own ? VISIT.split('#')[1] : null });
}

// A friend's room, in a link (lib/visit.ts).
const VISIT = '/visit#by=Sam&room=3.rain.dog.plant-books-camera&rated=9bZkp7q19f00dQw4w9WgXcQ9xuCn8ux2gbs8h6fcK_fRYaI7jNQXAC9IVRw6_OBlgSz8sSM2kNw8V_Fkw289';
// The result of going round to it, sent back.
const RETURNED = `${VISIT}&back=9bZkp7q19f09dQw4w9WgXcQ2xuCn8ux2gbs7jNQXAC9IVRw8_OBlgSz8sSM6&with=Ana`;

const SCENARIOS = {
  'landing-light': { path: '/', signedIn: false, theme: 'light', wait: '.welcome' },
  'landing-dark': { path: '/', signedIn: false, theme: 'dark', wait: '.welcome' },
  'today-light': { path: '/', theme: 'light', history: true, wait: '.feature' },
  'today-dark': { path: '/', theme: 'dark', history: true, wait: '.feature' },
  'today-cold': { path: '/', theme: 'light', history: true, ratedCount: 3, locked: true, wait: '.meter' },
  'watch-light': { path: '/watch/kurosawa001', theme: 'light', why: true, wait: '.watch' },
  'watch-dark': { path: '/watch/kurosawa001', theme: 'dark', why: true, wait: '.watch' },
  'diary-light': { path: '/diary', theme: 'light', history: true, wait: '.month' },
  'year': { path: '/year', theme: 'light', clock: '2026-12-05T18:00:00Z', wait: '.year__part' },
  'year-dark-mobile': { path: '/year', theme: 'dark', clock: '2026-12-05T18:00:00Z', wait: '.year__part', mobile: true },
  'year-empty': { path: '/year', theme: 'light', yearEmpty: true, clock: '2026-12-05T18:00:00Z', wait: '.page-head' },
  'year-card': { path: '/year', theme: 'light', clock: '2026-12-05T18:00:00Z', wait: '.year__part', act: async (page) => { await page.click('.year__part .btn'); await page.waitForSelector('.share-panel__card img', { timeout: 20000 }); } },
  'year-card-riso': { path: '/year', theme: 'light', clock: '2026-12-05T18:00:00Z', wait: '.year__part', act: async (page) => { await page.click('.year__part .btn'); await page.waitForSelector('.share-panel__card img', { timeout: 20000 }); await page.click('.share-panel .chip--edition:nth-child(3)'); await page.waitForTimeout(500); await page.waitForSelector('.share-panel__card img', { timeout: 20000 }); } },
  'diary-import': { path: '/diary?tab=import', theme: 'light', wait: '.takeout' },
  'diary-import-dark-mobile': { path: '/diary?tab=import', theme: 'dark', wait: '.takeout', mobile: true },
  'history-light': { path: '/diary?tab=history', theme: 'light', history: true, wait: '.row' },
  'profile-light': { path: '/profile/u-sam', theme: 'light', wait: '.profile-head' },
  'settings-light': { path: '/settings', theme: 'light', wait: '.setting-group' },
  'search-light': { path: '/search', theme: 'light', wait: '.searchbar', act: async (page) => { await page.fill('#q', 'film essays'); await page.click('button[type=submit]'); await page.waitForSelector('.rows .row'); } },
  'privacy-light': { path: '/privacy', theme: 'light', wait: '.legal' },
  'watch-rated': { path: '/watch/mine0000001', theme: 'light', wait: '.watch' },
  'saved-light': { path: '/saved', theme: 'light', wait: '.minutes__pick' },
  'saved-dark': { path: '/saved', theme: 'dark', wait: '.minutes__pick' },
  'saved-calming': { path: '/saved', theme: 'light', wait: '.minutes__pick', act: async (page) => { await page.click('.filters__row:nth-child(2) .chip:first-child'); await page.waitForTimeout(400); } },
  'saved-empty': { path: '/saved', theme: 'light', savedEmpty: true, wait: '.empty' },
  'saved-mobile': { path: '/saved', theme: 'light', wait: '.minutes__pick', mobile: true },
  'share-light': { path: '/share?text=Watch%20this%20https%3A%2F%2Fyoutu.be%2Fsaved000002', theme: 'light', wait: '.share' },
  'polls-light': { path: '/polls', theme: 'light', wait: '.poll-card' },
  'poll-upcoming': { path: '/polls/2026', theme: 'light', phase: 'upcoming', wait: '.contents' },
  'poll-upcoming-dark': { path: '/polls/2026', theme: 'dark', phase: 'upcoming', wait: '.contents' },
  'poll-nominations': { path: '/polls/2026', theme: 'light', phase: 'nominations', clock: '2026-12-05T18:00:00Z', wait: '.slots' },
  'poll-nominations-dark': { path: '/polls/2026', theme: 'dark', phase: 'nominations', clock: '2026-12-05T18:00:00Z', wait: '.slots' },
  'poll-nominate-open': { path: '/polls/2026', theme: 'light', phase: 'nominations', clock: '2026-12-05T18:00:00Z', wait: '.slots', act: async (page) => { await page.click('#video-essay .slot__empty:not([disabled])'); await page.waitForSelector('.nominate'); } },
  // Offers of an email, and the page that stops them.
  'email-ask-poll': { path: '/polls/2026', theme: 'light', emails: true, phase: 'nominations', clock: '2027-01-05T18:00:00Z', wait: '.email-ask' },
  'email-ask-poll-mobile': { path: '/polls/2026', theme: 'dark', emails: true, phase: 'nominations', clock: '2027-01-05T18:00:00Z', wait: '.email-ask', mobile: true },
  'email-ask-today': { path: '/', theme: 'light', emails: true, history: true, wait: '.email-ask' },
  'email-ask-today-yes': { path: '/', theme: 'dark', emails: true, history: true, mobile: true, wait: '.email-ask', act: async (page) => { await page.click('text=Yes, email me'); await page.waitForSelector('.email-ask[role="status"]'); } },
  'email-settings': { path: '/settings', theme: 'light', emails: true, wait: '#email-poll' },
  'email-stop': { path: '/stop-emails?t=u.picks.sig', signedIn: false, theme: 'light', wait: '.stop-emails' },
  'email-stop-done': { path: '/stop-emails?t=u.picks.sig', signedIn: false, theme: 'dark', mobile: true, wait: '.stop-emails', act: async (page) => { await page.click('.stop-emails .btn'); await page.waitForSelector('text=Stopped.'); } },
  'email-stop-broken': { path: '/stop-emails', signedIn: false, theme: 'light', wait: 'text=isn’t complete' },
  'poll-incoming': { path: '/polls/2026?nominate=mine0000001', theme: 'light', phase: 'nominations', clock: '2026-12-05T18:00:00Z', wait: '.incoming' },
  'poll-nominations-mobile': { path: '/polls/2026', theme: 'light', phase: 'nominations', clock: '2026-12-05T18:00:00Z', wait: '.slots', mobile: true },
  'poll-voting': { path: '/polls/2026', theme: 'light', phase: 'voting', voted: true, clock: '2027-02-12T18:00:00Z', wait: '.ballot-row' },
  'poll-voting-dark': { path: '/polls/2026', theme: 'dark', phase: 'voting', voted: true, clock: '2027-02-12T18:00:00Z', wait: '.ballot-row' },
  'poll-voting-mobile': { path: '/polls/2026', theme: 'dark', phase: 'voting', voted: true, clock: '2027-02-12T18:00:00Z', wait: '.ballot-row', mobile: true },
  'poll-results': { path: '/polls/2026/results', theme: 'light', clock: '2027-03-10T18:00:00Z', wait: '.winner' },
  'poll-results-dark': { path: '/polls/2026/results', theme: 'dark', clock: '2027-03-10T18:00:00Z', wait: '.winner' },
  'poll-results-mobile': { path: '/polls/2026/results', theme: 'light', clock: '2027-03-10T18:00:00Z', wait: '.winner', mobile: true },
  'watch-moods': { path: '/watch/mine0000001', theme: 'light', wait: '.tags' },
  'watch-nominate': { path: '/watch/mine0000001', theme: 'dark', clock: '2026-12-05T18:00:00Z', wait: '.next--poll' },
  'watch-sealed': { path: '/watch/essay000001', theme: 'light', sealed: true, clock: '2027-02-12T18:00:00Z', wait: '.watch__poll' },
  'today-december': { path: '/', theme: 'light', history: true, clock: '2026-12-05T18:00:00Z', wait: '.slip' },
  // Outreach: what people arriving from a shared link see.
  'landing-poll-mobile': { path: '/', signedIn: false, theme: 'dark', clock: '2026-12-05T18:00:00Z', wait: '.slip', mobile: true, act: async (page) => { await page.selectOption('.slip select', 'live-performance'); await page.fill('.slip input', 'https://youtu.be/dQw4w9WgXcQ'); await page.waitForTimeout(600); await page.locator('.slip').scrollIntoViewIfNeeded(); } },
  'landing-poll-voting': { path: '/', signedIn: false, theme: 'dark', clock: '2027-02-12T18:00:00Z', wait: '.slip' },
  'room-poll': { path: '/', signedIn: false, look: 'room', clock: '2026-12-05T18:00:00Z', wait: '.slip' },
  'room-poll-filled': { path: '/', signedIn: false, look: 'room', clock: '2026-12-05T18:00:00Z', wait: '.slip', act: async (page) => { await page.selectOption('.slip select', 'live-performance'); await page.fill('.slip input', 'https://youtu.be/dQw4w9WgXcQ'); await page.waitForTimeout(600); await page.locator('.slip').scrollIntoViewIfNeeded(); } },
  'room-poll-mobile': { path: '/', signedIn: false, look: 'room', clock: '2026-12-05T18:00:00Z', wait: '.slip', mobile: true, act: async (page) => { await page.selectOption('.slip select', 'live-performance'); await page.fill('.slip input', 'https://youtu.be/dQw4w9WgXcQ'); await page.waitForTimeout(600); await page.locator('.slip').scrollIntoViewIfNeeded(); } },
  'room-poll-voting': { path: '/', signedIn: false, look: 'room', theme: 'dark', clock: '2027-02-12T18:00:00Z', wait: '.slip' },
  'landing-poll': { path: '/', signedIn: false, theme: 'light', clock: '2026-12-05T18:00:00Z', wait: '.slip' },
  'poll-signed-out': { path: '/polls/2026', signedIn: false, theme: 'light', phase: 'nominations', clock: '2026-12-05T18:00:00Z', wait: '.poll-cta' },
  'poll-signed-out-mobile': { path: '/polls/2026', signedIn: false, theme: 'dark', phase: 'nominations', clock: '2026-12-05T18:00:00Z', wait: '.poll-cta', mobile: true },
  'poll-deeplink': { path: '/polls/2026?nominate=essay000002&category=video-essay', theme: 'light', phase: 'nominations', clock: '2026-12-05T18:00:00Z', wait: '.incoming' },
  'poll-deeplink-out': { path: '/polls/2026?nominate=essay000002&category=video-essay', signedIn: false, theme: 'light', phase: 'nominations', clock: '2026-12-05T18:00:00Z', wait: '.incoming', mobile: true },
  'poll-share-mine': { path: '/polls/2026', theme: 'light', phase: 'nominations', clock: '2026-12-05T18:00:00Z', wait: '.slots', act: async (page) => { await page.click('.poll-hero__actions .arrow-link'); await page.waitForSelector('.share-panel__card img', { timeout: 20000 }); } },
  'poll-share-mine-riso': { path: '/polls/2026', theme: 'light', phase: 'nominations', clock: '2026-12-05T18:00:00Z', wait: '.slots', act: async (page) => { await page.click('.poll-hero__actions .arrow-link'); await page.waitForSelector('.share-panel__card img', { timeout: 20000 }); await page.click('.share-panel .chip--edition:nth-child(3)'); await page.waitForTimeout(400); await page.waitForSelector('.share-panel__card img', { timeout: 20000 }); } },
  'poll-share-mine-cyanotype': { path: '/polls/2026', theme: 'dark', fullMine: true, phase: 'nominations', clock: '2026-12-05T18:00:00Z', wait: '.slots', act: async (page) => { await page.click('.poll-hero__actions .arrow-link'); await page.waitForSelector('.share-panel__card img', { timeout: 20000 }); await page.click('.share-panel .chip--edition:nth-child(4)'); await page.waitForTimeout(400); await page.waitForSelector('.share-panel__card img', { timeout: 20000 }); } },
  'poll-share-nominee': { path: '/polls/2026', theme: 'dark', phase: 'nominations', clock: '2026-12-05T18:00:00Z', wait: '.slots', act: async (page) => { await page.click('#explainer .row-group:first-child .row__actions button:last-child'); await page.waitForSelector('.share-panel__card img', { timeout: 20000 }); } },
  'poll-ballot-link': { path: '/polls/2026?v=khruangbin1', theme: 'light', phase: 'voting', voted: true, clock: '2027-02-12T18:00:00Z', wait: '.ballot-row[data-highlight]' },
  'poll-admin': { path: '/polls/2026', theme: 'light', phase: 'nominations', admin: true, clock: '2026-12-05T18:00:00Z', wait: '.admin-tools' },
  'share-nominate': { path: '/share?text=https%3A%2F%2Fyoutu.be%2Fsaved000002', theme: 'light', clock: '2026-12-05T18:00:00Z', wait: '.share', mobile: true },
  'saved-under5': { path: '/saved', theme: 'light', wait: '.minutes__pick', act: async (page) => { await page.click('.filters__row:first-child .chip:first-child'); await page.waitForTimeout(400); } },
  // Your five, lists, return reasons, admin.
  'five-editor': { path: '/five', theme: 'light', wait: '.five-slots' },
  'five-picker': { path: '/five', theme: 'light', wait: '.five-slots', act: async (page) => { await page.click('.five-col .five-slot--empty .textbtn').catch(() => {}); await page.evaluate(() => { const b = [...document.querySelectorAll('.five-slot__moves .textbtn')]; return b.length; }); } },
  'five-studio': { path: '/five', theme: 'light', wait: '.studio__card[data-ready="true"]', act: (page) => drawOnCard(page, 'riso', 'five-card-riso') },
  'five-studio-programme': { path: '/five', theme: 'light', wait: '.studio__card[data-ready="true"]', act: (page) => drawOnCard(page, 'programme', 'five-card-programme') },
  'five-studio-dark': { path: '/five', theme: 'dark', wait: '.studio__card[data-ready="true"]', act: (page) => drawOnCard(page, 'late', 'five-card-late') },
  'five-studio-cyan': { path: '/five', theme: 'light', wait: '.studio__card[data-ready="true"]', act: (page) => drawOnCard(page, 'cyanotype', 'five-card-cyanotype', 'post') },
  'five-studio-mobile': { path: '/five', theme: 'light', wait: '.studio__card[data-ready="true"]', mobile: true, act: async (page) => { await page.evaluate(() => document.querySelector('.five-share').scrollIntoView()); await page.waitForTimeout(300); } },
  'five-public': { path: '/five/u-sam', signedIn: false, theme: 'light', wait: '.programme' },
  'five-public-mobile': { path: '/five/u-sam', signedIn: false, theme: 'dark', wait: '.programme', mobile: true },
  'lists-light': { path: '/lists', theme: 'light', wait: '.list-rows' },
  'list-owner': { path: '/lists/list-rainy', theme: 'light', wait: '.programme' },
  'tier-owner': { path: '/lists/list-tier', theme: 'light', wait: '.tier-group' },
  'tier-owner-mobile': { path: '/lists/list-tier', theme: 'dark', wait: '.tier-group', mobile: true },
  'tier-visitor-mobile': { path: '/lists/list-tier', signedIn: false, listMine: false, theme: 'light', wait: '.tier-group', mobile: true },
  'tier-share': { path: '/lists/list-tier', theme: 'light', listMine: false, wait: '.tier-group', act: async (page) => { await page.click('.list-actions .btn--ghost'); await page.waitForSelector('.share-panel__card img', { timeout: 20000 }); } },
  'tier-new-signedout': { path: '/lists?new=tiers', signedIn: false, theme: 'light', wait: '.empty' },
  'tier-new': { path: '/lists?new=tiers', theme: 'light', wait: '.list-rows' },
  'list-visitor-mobile': { path: '/lists/list-rainy', signedIn: false, listMine: false, theme: 'light', wait: '.programme', mobile: true },
  'list-share': { path: '/lists/list-rainy', theme: 'dark', listMine: false, wait: '.programme', act: async (page) => { await page.click('.list-actions .btn--ghost'); await page.waitForSelector('.share-panel__card img', { timeout: 20000 }); } },
  'watch-addtolist': { path: '/watch/mine0000001', theme: 'light', wait: '.watch', act: async (page) => { await page.click('.add-to-list .textbtn'); await page.waitForSelector('.add-to-list__menu .check'); } },
  'profile-me': { path: '/profile/me', theme: 'light', wait: '.favourites--five' },
  'today-seen': { path: '/', theme: 'light', history: true, wait: '.feature', act: async (page) => { await page.click('.feature .pick-actions .textbtn:first-child'); await page.click('.bill--four .entry:nth-child(2) .pick-actions .textbtn:first-child'); await page.click('.bill--four .entry:nth-child(1) .pick-actions .textbtn:last-child'); await page.click('.more .arrow-link'); } },
  'today-seen-mobile': { path: '/', theme: 'dark', history: true, mobile: true, wait: '.feature', act: async (page) => { await page.click('.feature .pick-actions .textbtn:first-child'); await page.click('.bill--four .entry:nth-child(2) .pick-actions .textbtn:first-child'); await page.click('.more .arrow-link'); } },
  'today-return': { path: '/', theme: 'light', history: true, away: true, fiveEmpty: true, wait: '.since' },
  'today-cold-five': { path: '/', theme: 'light', history: false, ratedCount: 2, locked: true, shelfEmpty: true, wait: '.doors--three' },
  // The first five minutes: the shelf, before and after signing in.
  'room': { path: '/', signedIn: false, look: 'room', wait: '.room__stage.is-ready' },
  'room-mobile': { path: '/', signedIn: false, look: 'room', mobile: true, wait: '.room__stage.is-ready' },
  'room-rated': { path: '/', signedIn: false, look: 'room', wait: '.room__stage.is-ready', act: async (page) => { await rateRoom(page, [9, 7]); await page.click('[aria-label="Make it evening"]'); await page.waitForTimeout(4000); } },
  'room-done': { path: '/', signedIn: false, look: 'room', wait: '.room__stage.is-ready', act: async (page) => { await rateRoom(page, [9, 0, 7, 10, 6, 8]); await page.waitForSelector('.room__ready'); } },
  'room-done-mobile': { path: '/', signedIn: false, look: 'room', mobile: true, wait: '.room__stage.is-ready', act: async (page) => { await rateRoom(page, [9, 7, 10, 6, 8]); await page.waitForSelector('.room__ready'); await page.waitForTimeout(2000); } },
  'room-maker': { path: '/', signedIn: false, look: 'room', wait: '.room__stage.is-ready', act: async (page) => { await page.click('text=Make it yours'); for (const label of ['The city', 'Dog', 'Camera']) await page.click(`.maker__chip:text-is("${label}")`); await page.click('.maker__swatch[aria-label="Sage"]'); await page.waitForTimeout(1500); } },
  'room-film': { path: '/', signedIn: false, look: 'room', wait: '.room__stage.is-ready', act: async (page) => { await page.click('text=Watch it'); await page.waitForSelector('.film__screen > div'); } },
  'room-tiktok': { path: '/', signedIn: false, look: 'room', mobile: true, agent: 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36 musical_ly BytedanceWebview', wait: '.room__stage.is-ready', act: async (page) => { await rateRoom(page, [9]); await page.click('.room__join .room-btn'); await page.waitForSelector('.way-out'); } },
  'room-share-mobile': { path: '/', signedIn: false, look: 'room', mobile: true, wait: '.room__stage.is-ready', act: async (page) => { await rateRoom(page, [9, 7, 10, 6, 8]); await page.click('.room__tools >> text=Share'); await page.waitForSelector('.postcard img'); } },
  'visit': { path: VISIT, signedIn: false, look: 'room', wait: '.room__stage.is-ready' },
  'visit-mobile': { path: VISIT, signedIn: false, look: 'room', mobile: true, wait: '.room__stage.is-ready', act: async (page) => { await rateRoom(page, [9]); } },
  'visit-result': { path: VISIT, signedIn: false, look: 'room', wait: '.room__stage.is-ready', act: async (page) => { await rateRoom(page, [9, 2, 0, 10, 8, 6]); await page.waitForSelector('.room__ready'); } },
  'visit-result-mobile': { path: VISIT, signedIn: false, look: 'room', mobile: true, wait: '.room__stage.is-ready', act: async (page) => { await rateRoom(page, [9, 2, 10, 8, 6]); await page.waitForSelector('.room__ready'); } },
  'visit-member': { path: VISIT, signedIn: true, look: 'room', wait: '.room__stage.is-ready' },
  'visit-send': { path: VISIT, signedIn: false, look: 'room', wait: '.room__stage.is-ready', act: sendResult },
  'visit-send-mobile': { path: VISIT, signedIn: false, look: 'room', mobile: true, wait: '.room__stage.is-ready', act: sendResult },
  'visit-returned': { path: RETURNED, signedIn: false, look: 'room', wait: '.room__stage.is-ready', act: (page) => page.waitForTimeout(2500) },
  'visit-returned-mobile': { path: RETURNED, signedIn: false, look: 'room', mobile: true, wait: '.room__stage.is-ready', act: (page) => page.waitForTimeout(2500) },
  'visit-returned-own': { path: RETURNED, signedIn: true, look: 'room', own: true, wait: '.room__stage.is-ready', act: (page) => page.waitForTimeout(2500) },
  'visit-follow-member': { path: VISIT.replace('#', '#from=u-sam-0001&'), signedIn: true, look: 'room', wait: '.room__stage.is-ready', act: async (page) => { await rateRoom(page, [9, 2, 0, 10, 8, 6]); await page.waitForSelector('.room__ready'); } },
  'today-host': { path: '/', signedIn: true, host: 'u-sam-0001', wait: '.feature' },
  'room-today-host': { path: '/', signedIn: true, look: 'room', host: 'u-sam-0001', wait: '.room__stage.is-ready' },
  'room-today-host-mobile': { path: '/', signedIn: true, look: 'room', host: 'u-sam-0001', mobile: true, locked: true, ratedCount: 2, wait: '.room__stage.is-ready' },
  'room-today': { path: '/', signedIn: true, look: 'room', wait: '.room__stage.is-ready' },
  'room-today-mobile': { path: '/', signedIn: true, look: 'room', mobile: true, wait: '.room__stage.is-ready' },
  'room-today-new': { path: '/', signedIn: true, look: 'room', locked: true, ratedCount: 2, wait: '.room__stage.is-ready' },
  'landing-shelf': { path: '/', signedIn: false, theme: 'light', wait: '.shelf', act: async (page) => { await rateShelf(page, [9, 0, 7]); } },
  'landing-shelf-dark-mobile': { path: '/', signedIn: false, theme: 'dark', mobile: true, wait: '.shelf', act: async (page) => { await rateShelf(page, [9, 7]); } },
  'landing-done': { path: '/', signedIn: false, theme: 'light', wait: '.shelf', act: async (page) => { await rateShelf(page, [9, 7, 10, 6, 8]); await page.waitForSelector('.example--done'); } },
  'landing-done-mobile': { path: '/', signedIn: false, theme: 'dark', mobile: true, wait: '.shelf', act: async (page) => { await rateShelf(page, [9, 7, 10, 6, 8]); await page.waitForSelector('.example--done'); } },
  'landing-tiktok': { path: '/', signedIn: false, theme: 'light', mobile: true, agent: 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36 musical_ly BytedanceWebview', wait: '.shelf', act: async (page) => { await rateShelf(page, [9]); await page.evaluate(() => window.scrollTo(0, 0)); await page.click('.welcome__copy .btn'); await page.waitForSelector('.way-out'); } },
  'today-first': { path: '/', theme: 'light', history: false, ratedCount: 0, locked: true, wait: '.shelf' },
  'today-first-mobile': { path: '/', theme: 'dark', history: false, ratedCount: 0, locked: true, mobile: true, wait: '.shelf' },
  'today-first-ready': { path: '/', theme: 'dark', history: false, ratedCount: 4, locked: true, wait: '.shelf', act: async (page) => { await rateShelf(page, [9]); await page.waitForSelector('.progress .btn'); } },
  'today-first-more': { path: '/', theme: 'light', history: false, ratedCount: 6, wait: '.shelf' },
  'admin-mobile': { path: '/admin', theme: 'light', wait: '.step-table', mobile: true },
  'admin-light': { path: '/admin', theme: 'light', wait: '.tally' },
  'watch-similar': { path: '/watch/mine0000001', theme: 'light', wait: '.similar', act: async (page) => { await page.click('.similar .btn'); await page.waitForSelector('.similar__list'); } },
  'watch-similar-mobile': { path: '/watch/mine0000001', theme: 'dark', wait: '.similar', mobile: true, act: async (page) => { await page.click('.similar .btn'); await page.waitForSelector('.similar__list'); await page.evaluate(() => document.querySelector('.similar').scrollIntoView()); } },
  'how-it-works': { path: '/how-it-works', theme: 'light', wait: '.page-head' },
  'how-it-works-mobile': { path: '/how-it-works', theme: 'dark', wait: '.page-head', mobile: true },
  // Personas, for the write-up.
  'persona-hannah': { path: '/saved', theme: 'light', mobile: true, wait: '.minutes__pick', act: async (page) => { await page.selectOption('#minutes', '15'); await page.click('.filters__row:nth-child(2) .chip:nth-child(2)'); await page.waitForTimeout(400); } },
  'persona-tom': { path: '/saved', theme: 'light', wait: '.minutes__pick', act: async (page) => { await page.click('.filters__row:first-child .chip:last-child'); await page.click('.saved-head .segmented button:nth-child(3)'); await page.waitForTimeout(400); } },
  'persona-ines': { path: '/polls/2026', theme: 'dark', phase: 'voting', voted: true, clock: '2027-02-12T18:00:00Z', wait: '.ballot-row' },
  'landing-mobile': { path: '/', signedIn: false, theme: 'light', wait: '.welcome', mobile: true },
  'today-mobile': { path: '/', theme: 'light', history: true, wait: '.feature', mobile: true },
  'room-trying': { view: true, path: '/', signedIn: false, look: 'room', wait: '.room__stage.is-ready', act: (page) => tryScore(page, 7) },
  'room-trying-evening': { view: true, path: '/', signedIn: false, look: 'room', wait: '.room__stage.is-ready', act: async (page) => { await page.click('[aria-label="Make it evening"]'); await page.waitForTimeout(3500); await tryScore(page, 4); } },
  'room-trying-mobile': { view: true, path: '/', signedIn: false, mobile: true, look: 'room', wait: '.room__stage.is-ready', act: (page) => tryScore(page, 9) },
  'room-film-trying': { view: true, path: '/', signedIn: false, look: 'room', wait: '.room__stage.is-ready', act: async (page) => { await page.click('text=Watch it'); await page.waitForSelector('.film__screen > div'); await page.hover('.film [data-n="8"]'); } },
  'landing-trying': { view: true, path: '/', signedIn: false, theme: 'light', wait: '.shelf', act: (page) => tryScore(page, 8) },
  'landing-trying-mobile': { view: true, path: '/', signedIn: false, theme: 'dark', mobile: true, wait: '.shelf', act: (page) => tryScore(page, 6) },
  'watch-trying': { view: true, path: '/watch/kurosawa001', theme: 'light', wait: '.watch', act: (page) => tryScore(page, 9) },
  'watch-mobile': { path: '/watch/kurosawa001', theme: 'dark', why: true, wait: '.watch', mobile: true },
};

/** Picks an edition, draws a stroke, writes a word and stamps the card, then saves the finished image. */
async function drawOnCard(page, edition, file, shape) {
  const names = { programme: 'Programme', late: 'Late show', riso: 'Riso', cyanotype: 'Cyanotype' };
  await page.evaluate(() => document.querySelector('.five-share').scrollIntoView());
  await page.click(`.chip--edition:has-text("${names[edition]}")`);
  if (shape) await page.click(`.studio__options .chip:has-text("${shape === 'post' ? 'Post' : 'Square'}")`);
  await page.waitForSelector('.studio__card[data-ready="true"]');
  const box = await page.locator('.ink__canvas').boundingBox();
  const at = (fx, fy) => [box.x + box.width * fx, box.y + box.height * fy];
  await page.click('.studio__tools .chip:has-text("Pen")');
  // A loop around the first title, by hand.
  const loop = [];
  for (let t = 0; t <= 1.05; t += 0.04) loop.push(at(0.52 + 0.4 * Math.cos(t * 2 * Math.PI) * (1 + t * 0.04), 0.355 + 0.035 * Math.sin(t * 2 * Math.PI)));
  await page.mouse.move(...loop[0]);
  await page.mouse.down();
  for (const pt of loop) await page.mouse.move(pt[0], pt[1], { steps: 2 });
  await page.mouse.up();
  // An arrow to it.
  await page.mouse.move(...at(0.82, 0.2));
  await page.mouse.down();
  await page.mouse.move(...at(0.78, 0.27), { steps: 12 });
  await page.mouse.move(...at(0.74, 0.31), { steps: 8 });
  await page.mouse.up();
  await page.click('.studio__tools .chip:has-text("Write")');
  await page.mouse.click(...at(0.5, 0.17));
  await page.keyboard.type('watch this first');
  await page.keyboard.press('Enter');
  await page.click('.studio__tools .chip:has-text("Stamp")');
  await page.mouse.click(...at(0.7, 0.88));
  await page.waitForTimeout(900);
  const data = await page.evaluate(() => {
    const base = document.querySelector('.studio__base');
    const ink = document.querySelector('.ink__canvas');
    const c = document.createElement('canvas');
    c.width = base.width;
    c.height = base.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(base, 0, 0);
    ctx.drawImage(ink, 0, 0);
    return c.toDataURL('image/png').split(',')[1];
  });
  fs.writeFileSync(path.join(OUT, `${file}.png`), Buffer.from(data, 'base64'));
  await page.click('.studio__tools .chip[aria-pressed="true"]');
}

/** Works down the starter shelf: a score rates, 0 is "Haven't seen it". */
async function rateShelf(page, scores) {
  for (const n of scores) {
    const was = await page.textContent('.shelf__title');
    if (n) await page.click(`.shelf [data-n="${n}"]`);
    else await page.click('.shelf__rate .btn');
    await page.waitForFunction((t) => (document.querySelector('.shelf__title') || {}).textContent !== t, was, { timeout: 5000 });
  }
}

/** Points at a score without giving it: a mouse over it, or a finger slid along to it and held. Use with `view`. */
async function tryScore(page, n) {
  const scale = page.locator('.keys, .rating:not([data-readonly]) .rating__cells').first();
  await scale.scrollIntoViewIfNeeded();
  const box = await scale.boundingBox();
  const at = (k) => ({ x: box.x + ((k - 0.5) / 10) * box.width, y: box.y + box.height * 0.6 });
  if (page.viewportSize().width > 700) await page.mouse.move(at(n).x, at(n).y);
  else {
    const touch = await page.context().newCDPSession(page);
    const send = (type, k) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: [at(k)] });
    await send('touchStart', 3);
    for (let k = 4; k <= n; k++) await send('touchMove', k);
  }
  await page.waitForTimeout(4000);
}

/** The same in the room. */
async function rateRoom(page, scores) {
  const title = () => page.textContent('.room__now h2');
  for (const n of scores) {
    const was = await title();
    if (n) await page.click(`.room .keys__key:nth-child(${n})`);
    else await page.click('text=Haven’t seen it');
    await page.waitForFunction((t) => { const now = document.querySelector('.room__now h2').textContent; return now !== t && !now.startsWith('You gave'); }, was, { timeout: 8000 });
  }
}
async function sendResult(page) {
  await rateRoom(page, [9, 2, 0, 10, 8, 6]);
  await page.click('.room__ready >> text=Send Sam the result');
  await page.waitForSelector('.postcard img');
  await page.fill('#postcard-name', 'Ana');
  await page.waitForTimeout(3000);
}

(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] }); // The room is painted with WebGL.
  for (const [name, sc] of Object.entries(SCENARIOS)) {
    if (!WANT.includes('all') && !WANT.includes(name)) continue;
    const opts = sc.mobile ? { ...devices[process.env.SHOTS_DEVICE || 'iPhone 13'], ...(sc.agent ? { userAgent: sc.agent } : {}) } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: DSF };
    const context = await browser.newContext(opts);
    await wire(context, sc);
    await prime(context, sc);
    const page = await context.newPage();
    if (sc.clock) await page.clock.setFixedTime(new Date(sc.clock));
    page.on('pageerror', (e) => console.log(`[${name}] pageerror:`, e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.log(`[${name}] console:`, m.text().slice(0, 200)); });
    try {
      await page.goto(BASE + sc.path, { waitUntil: 'networkidle', timeout: 180000 });
      await page.waitForSelector(sc.wait, { timeout: 60000 });
      if (sc.act && !sc.view) await sc.act(page);
      // Scroll through so lazy-loaded stills arrive before the capture.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 500) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 50));
        }
        window.scrollTo(0, 0);
      });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(600);
      // `view`: acted on last and shot as it is on screen, because scrolling moves the mouse off.
      if (sc.act && sc.view) await sc.act(page);
      // Anything wider than the screen makes phones open the page zoomed in.
      const wide = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth <= vw + 1) return null;
        const out = [];
        for (const el of document.querySelectorAll('body *')) {
          const r = el.getBoundingClientRect();
          if (r.right > vw + 1 && r.width > 0) {
            let clipped = false;
            for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
              const o = getComputedStyle(p).overflowX;
              if (o !== 'visible') { clipped = true; break; }
            }
            if (!clipped) out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} +${Math.round(r.right - vw)}px`);
          }
        }
        return { by: document.documentElement.scrollWidth - vw, culprits: [...new Set(out)].slice(0, 6) };
      });
      if (wide) console.log(`[${name}] WIDER than the screen by ${wide.by}px:`, wide.culprits.join(', '));
      const file = path.join(OUT, `${name}${DSF > 1 ? '@2x' : ''}.png`);
      await page.screenshot({ path: file, fullPage: !sc.view && (!sc.mobile || process.env.SHOTS_FULL === '1') });
      // A story card drawn on the page is saved at full size too.
      const card = await page
        .evaluate(() => {
          // Copied through a canvas: the page's CSP rightly won't let it fetch blob: URLs.
          const img = document.querySelector('.share-panel__card img');
          if (!img || !img.naturalWidth) return null;
          const c = document.createElement('canvas');
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          c.getContext('2d').drawImage(img, 0, 0);
          return c.toDataURL('image/png').split(',')[1];
        })
        .catch(() => null);
      if (card) fs.writeFileSync(path.join(OUT, `${name}-card.png`), Buffer.from(card, 'base64'));
      console.log('shot', file);
    } catch (e) {
      console.log(`[${name}] FAILED:`, e.message.split('\n')[0]);
      await page.screenshot({ path: path.join(OUT, `${name}-failed.png`) }).catch(() => {});
    }
    await context.close();
  }
  await browser.close();
})();
