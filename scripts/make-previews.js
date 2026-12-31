/**
 * The pictures that show when someone pastes a link to the front page or to a
 * room (public/preview.jpg and public/preview-visit.jpg, 1200 × 630), painted by
 * the room's own engine. The titles are ours, not YouTube's, and the name of the
 * site isn't in them, so they outlast a rename. And the pictures at the top of
 * the emails (public/email/, lib/emailTemplates.ts), closer in and with the
 * email's headline on the laptop.
 *
 *   npm run dev -- -p 3123, then node scripts/make-previews.js
 *   (add email/ to make only the emails')
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const BASE = process.env.SHOTS_BASE || 'http://localhost:3123';
// Real shelf ids, so the page knows the order; what they're called here is made up.
const IDS = ['dQw4w9WgXcQ', '_OBlgSz8sSM', 'h6fcK_fRYaI', 'Dd7FixvoKBw', '0e3GPea1Tyg', '9bZkp7q19f0'];
const WALL = [
  ['Cried at a cartoon', 10],
  ['Three hours about trains', 9],
  ['That one live set', 9],
  ['Cat, 2007', 8],
  ['Dad sent this', 8],
];
const PREVIEWS = [
  { file: 'preview.jpg', says: 'Seen anything good lately?', room: '0.sunset.cat.guitar-ramen-planet' },
  { file: 'preview-visit.jpg', says: 'How similar is our taste?', room: '6.sunset.cat.plant-books-cake' },
  { file: 'email/ballot.jpg', says: 'It’s not just you.', room: '2.sunset.cat.plant-camera-cake' },
  { file: 'email/voting.jpg', says: 'Over to you.', room: '4.snow.owl.books-ramen-planet' },
  { file: 'email/results.jpg', says: 'And the winners are…', room: '5.city.dog.cake-guitar-planet' },
  { file: 'email/weekend-1.jpg', says: 'Got plans this weekend?', room: '0.sunset.cat.guitar-ramen-planet' },
  { file: 'email/weekend-2.jpg', says: 'Got plans this weekend?', room: '3.rain.dog.plant-books-camera' },
  { file: 'email/weekend-3.jpg', says: 'Got plans this weekend?', room: '7.city.owl.controller-ramen-plant' },
];
// Emails are read small, so theirs comes in close, and sharper.
const EMAIL = { x: 360, y: 118, width: 800, height: 500 };

(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  fs.mkdirSync(path.join(__dirname, '..', 'public', 'email'), { recursive: true });
  const wanted = PREVIEWS.filter(({ file }) => !process.argv[2] || file.startsWith(process.argv[2]));
  for (const { file, says, room } of wanted) {
    const close = file.startsWith('email/');
    const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: close ? 1.4 : 1 });
    const titles = new Map([[IDS[0], says], ...WALL.map(([title], i) => [IDS[i + 1], title])]);
    await page.route('**/api/video-details', (r) =>
      r.fulfill({ json: { videos: r.request().postDataJSON().videoIds.map((id) => ({ id, title: titles.get(id), channel: '' })) } })
    );
    await page.route(/ytimg\.com|youtube/, (r) => r.abort());
    // Rated already, so the sleeves show their scores.
    await page.addInitScript(
      (ratings) => localStorage.setItem('matinee_shelf', JSON.stringify({ ratings, at: Date.now() })),
      WALL.map(([, score], i) => ({ videoId: IDS[i + 1], score }))
    );
    const rated = [...WALL.map(([, score], i) => IDS[i + 1] + (score % 10)), `${IDS[0]}5`].join('');
    await page.goto(`${BASE}/visit#room=${room}&rated=${rated}`);
    await page.addStyleTag({ content: '.masthead, .room__side, .room__dock, nextjs-portal { display: none !important }' });
    // "Keep going" brings the one unrated video, our line, up on the laptop.
    await page.waitForSelector('.room__stage.is-ready');
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Keep going')?.click());
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(__dirname, '..', 'public', file), type: 'jpeg', quality: close ? 80 : 84, clip: close ? EMAIL : { x: 285, y: 0, width: 1200, height: 630 } });
    console.log('made', file);
    await page.close();
  }
  await browser.close();
})();
