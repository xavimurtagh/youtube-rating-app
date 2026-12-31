/**
 * Every email with made-up videos (lib/emailSamples.ts), as pictures and as
 * text, in .screenshots/. Look at them before changing what an email says.
 *
 *   node scripts/email-previews.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.SHOTS_DIR || path.join(root, '.screenshots');
const ORIGIN = 'https://example.com';

fs.mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } });
const { SAMPLES, sampleMail } = await vite.ssrLoadModule('/lib/emailSamples.ts');
const browser = await chromium.launch();

const views = [
  ['light', { viewport: { width: 760, height: 900 }, colorScheme: 'light', deviceScaleFactor: 2 }],
  ['dark-phone', { viewport: { width: 375, height: 800 }, colorScheme: 'dark', deviceScaleFactor: 2 }],
];
await Promise.all(
  SAMPLES.flatMap((sample) => {
    const mail = sampleMail(sample, 'Alex Moreau', { origin: ORIGIN, stopUrl: `${ORIGIN}/stop-emails?t=sample`, postal: null });
    fs.writeFileSync(path.join(OUT, `email-${sample}.txt`), `Subject: ${mail.subject}\n\n${mail.text}`);
    return views.map(async ([name, options]) => {
      const page = await browser.newPage(options);
      await page.route(`${ORIGIN}/**`, (r) => r.fulfill({ path: path.join(root, 'public', new URL(r.request().url()).pathname) }));
      await page.setContent(mail.html, { waitUntil: 'networkidle' });
      await page.screenshot({ path: path.join(OUT, `email-${sample}-${name}.png`), fullPage: true });
      await page.close();
    });
  })
);
await Promise.all([browser.close(), vite.close()]);
console.log(`Wrote ${SAMPLES.length} emails to ${OUT}`);
