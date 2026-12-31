# Manzara design guide

**Concept: a programme, not a feed.** The app is built like a repertory cinema's
printed programme: a short bill for the day, every film with the reason it's on
it, and a definite end. A gallery, not a casino.

**References** — what each does right, and what we take from it:

| Reference | What it gets right | What we borrow |
| --- | --- | --- |
| Letterboxd | Restraint; the content is the art | Posters/stills carry the page; the chrome stays quiet |
| Mubi | Editorial curation, a finite daily pick | "Now showing", the finite programme |
| Criterion | A collection as identity | The sense of a canon; a short, deliberate selection |
| Are.na | Calm, no algorithmic pressure | Generous space, nothing shouting |
| Pitchfork | The score as typography | Ratings set large in the serif: "8.4" |
| Metrograph | Art-house cinema brand | Paper, ink, one warm accent |

## The rules

These are what keep the product from looking templated. Check every new screen
against them. (The room is the one exception: see below.)

1. **Three typefaces, no more.** Newsreader for voice (headlines, titles,
   reasons, scores); Schibsted Grotesk for interface (navigation, labels,
   buttons, body); IBM Plex Mono for figures (dates, durations, counts,
   numbering).
2. **One accent.** Projector amber is for ratings, focus and the active nav
   item. Nothing else is coloured; hierarchy comes from scale and space.
3. **Hairlines, not boxes.** Use the `--rule` tokens. No drop shadows, no
   gradients, no blur, no floating cards. Corners are 2px at most (avatars are
   the only circles).
4. **No emoji and no icon packs.** Text glyphs (→ ↗ ↓ ×) only, sparingly. The
   drawn marks are the half-filled circle on the Lights toggle and the
   sprocket: ten in the rating strip, one on its own for Save and for a
   nomination's place on the ballot (hollow, then filled).
5. **One big thing per screen.** A headline, a feature, a title — then quieter
   material. Today is: greeting, one feature, a row of four, friends, an end.
6. **Every recommendation shows its reason**, in italic serif: one short
   sentence ("Sam, your 82% taste match, gave it a 9."). Cards carry no other
   numbers: no numbering, no scores.
7. **Less, until it's needed.** One job per card. No scattered uppercase
   labels; a heading or a question does the work ("How was it?"). Detail
   appears when it's useful: the community score shows after you rate, the
   longer list sits behind "Seven more picks".
8. **Nothing endless by default.** Picks come first and are complete in
   themselves; members can keep browsing, but more loads only when they ask
   ("Show more"). No infinite scroll, no autoplay, no red badges or counters,
   and nothing that rewards watching more.
9. **Never cover YouTube's player.** Prompts appear beside it.
10. **Real content in every mock.** Real titles, real lengths, real names —
   never "Lorem ipsum" or "Video title".

## Voice

- Sentence case everywhere. Plain, specific, warm. No exclamation marks.
- Never: "AI-powered", "unlock", "supercharge", "seamless", "journey", "elevate".
- Spell out small numbers in prose ("Five picks for today", "Six to go").
- Greet people by name, once: "Good evening, Alex."
- Say what happened: "Saved. You gave it an 8." — not "Success!"
- Empty states invite, they don't apologise: "Nothing rated yet. Start with your
  watch history."

## Tokens

Defined in `styles/globals.css`.

| Token | Light (programme paper) | Dark (screening room) |
| --- | --- | --- |
| `--paper` | `#f3efe7` | `#13120f` |
| `--paper-2` | `#e9e3d8` | `#1c1a16` |
| `--ink` | `#1a1815` | `#ece6da` |
| `--ink-2` | `#534d45` | `#aaa295` |
| `--ink-3` | `#6c655c` (AA on both papers) | `#8a8176` (AA) |
| `--accent` | `#c0651e` | `#e29b4c` |
| `--accent-text` | `#964b0f` (AA on paper) | `#e7a660` |
| `--screen` | `#0e0d0b` (the player band is always dark) | `#0a0908` |

Type scale: `--t-display`, `--t-h1`, `--t-h2` (fluid via `clamp`), `--t-h3`,
`--t-title`, `--t-body` 1rem, `--t-small`, `--t-meta`, `--t-label`.
Spacing: `--s-1` … `--s-10` (4px to 136px). Page width `--page` 78rem; reading
width `--measure` 37rem.

## Signature details

- **The sprocket strip** — the rating control: ten marks like the perforations
  on film, each a little taller than the last. Tap one, or slide along and let
  go; sliding well away changes nothing. The number and what it means
  ("8 *Really good*", from `lib/scores.ts`) show above the marks, where a thumb
  doesn't cover them. In rows it's small, with the number only. Keyboard: arrows,
  Home/End, 1–9 and 0 for 10. Where a rating moves things on to the next video
  (`once`), arrows only move along the marks and Enter rates. The behaviour is in
  `components/useScale.js`, shared with the room. The same marks, level, form the
  "five ratings and your picks begin" meter.
- **The starter shelf** (`components/Shelf.js`): well-known videos one at a time,
  never a grid: a still, the strip, and "Haven't seen it". The score shows for a
  beat before the next one comes up, and one line says what you just did, with
  Undo. The same shelf is on the front page and on a newcomer's Today.
- **Stills** — 16:9, a hairline frame, colour slightly calmed until hover, so
  loud thumbnails sit quietly in the page.
- **The dateline** — mono, uppercase: FRIDAY 6 NOVEMBER 2026.
- **The single sprocket** — Save is one perforation that fills when you keep
  the video (with a small punch). The same mark says whether a nomination is
  on the ballot.
- **The question is the control** — "Got *20* minutes?": the number is the
  select, set in the headline itself. A mood filter extends the question
  ("…and want something calming?").
- **The reel** — your Saved list as a strip of film, one frame per video, as
  wide as it is long, with hour marks. Filters dim frames; the pick is amber.
- **Perforations for what's to come** — the poll's phase line: dotted (like
  film perforations) for future phases, solid ink for now, an amber tick at
  today. An empty Saved list is a strip of blank stock.
- **The poster numeral** — the poll's year, huge, in a hairline outline behind
  the headline ('26), like a festival poster. One per page, never filled.
- **Developing stills** — a still that arrives as the answer to something (a
  pick, a nomination, a winner) comes up like a print in the tray.
- **Chips** — filters and choices are 2px-cornered hairline rectangles that
  invert (ink, paper text) when pressed. Never pills.
- **Story cards** — 1080 × 1920, drawn on a canvas in the member's theme
  (`components/StoryCard.js`, shown in `SharePanel`): a mono label, the poster
  numeral, the headline in Newsreader, the sprocket strip lit by phase, then
  and the address, small. No call to action ("Make yours" and the like): a card
  should be worth posting for its own sake, and a slogan makes it an advert. Typographic only: never draw a YouTube
  still into a card. The image would be YouTube's, and a cross-origin image
  would stop the canvas from saving.
- **The link preview** — 1200 × 630 (`/api/og/poll`), the same composition on
  paper. The image renderer needs WOFF or TTF files, so it loads Newsreader and
  Plex Mono from `@fontsource`. Its palette copies the light tokens: change
  them together.
- On cards and previews the poster numeral is debossed (a fill one step darker
  than the paper), because image renderers can't outline text.

## The room

The front page and Today come in two looks, **Room** and **Plain**, with a
switch in the masthead. Everything above describes the plain look, which is
still the look of every other page. The room is a deliberate exception, for the
moment someone meets the site: a place of your own, at sunset, with your
favourites on the wall.

- **What it is.** One rendered room (`public/room/`), painted by a small WebGL
  engine (`components/room/`). The video is on a laptop, the scale is ten
  bulbs on a wire in the dock: they light up to the score you're on, and the string
  of lights round the window follows. What you rate goes up on the wall as a sleeve. Pull the sun down and
  the lights come on; stroke the cat.
- **Where its rules differ.** Caprasimo for headlines and numerals, Gochi Hand
  for the handwriting, Schibsted Grotesk for everything else. Round buttons, an
  orange of its own, shadows and depth. These live in `styles/room.css` and
  never leak into the plain look.
- **What doesn't change.** The voice, one job at a time, a reason for every
  pick, nothing that rewards watching, and nothing over YouTube's player.
- **Pressing play.** The picture leaves the laptop, comes flat and is gone
  before YouTube's own player starts in its place. The player is never tilted,
  tinted or covered.
- **Sleeves** (`components/room/sleeve.js`) are drawn from the title alone, never
  from a still. The title picks the colours and pattern, and no two on a wall
  match.
- **Yours.** Wall colour, view, company, three things on the desk and a name
  (`lib/room.ts`). They are choices, never rewards for rating or watching.
- **The postcard** is a 1080 × 1920 picture of the room and the five on its
  wall. No stills, no call to action. The top and bottom stay empty because
  story apps put their own buttons there.
- **Having someone round** (`/visit`). A friend's room, from the link they sent.
  You rate blind: their score goes on the sleeve, and is said, only after you've
  given yours. Then one number, the taste match, with the video you both loved
  and the one not to bring up. Sending it back comes first, then a room of your own.
- **The result, sent back.** A 1080 × 1920 picture in the postcard's style: both
  names, the room, the number, the sleeve they both loved and, in handwriting,
  the one they don't talk about. Its link opens the same room with the match on
  the dock, and says "you" only to the person whose room it is.
- **The poll's slip** (`.slip--room`). Under the dock, a slip of paper on the front
  of the desk: "My favourite *live performance* of 2026 was…", with the part you
  choose in handwriting and a print that appears when you paste a link. In the
  plain look it's the same sentence in Newsreader, beside an empty frame.
- **The link previews** (`public/preview.jpg`, `public/preview-visit.jpg`) are the
  room itself, made by `scripts/make-previews.js`. The titles in them are ours,
  and the site's name isn't there, so a rename doesn't date them.
- **Small screens.** Phones, tablets and nearly square windows get the room on
  top and the dock beneath it.
- **When it can't be painted.** Without WebGL there's a still of the room, with
  the wall drawn on it; the maker, the evening and the sound are left out. With
  reduced motion, things arrive without travelling.

## Editions and the hand

Cards people take away (Your five for now) come in **editions**: art-directed
prints in `lib/editions.js`, each a paper, a few inks and a texture that makes
it look printed rather than rendered.

- **Programme**: paper, ink and projector amber; the default.
- **Late show**: the dark theme's inks.
- **Riso**: two inks, blue and fluorescent pink. The pink lands a few pixels
  off-register, the way a second drum does, and drops out in specks.
- **Cyanotype**: a Prussian-blue coat brushed onto paper, with a ragged edge
  and uneven exposure; the type is the paper showing through.

Texture comes from a random source seeded by the member and the edition, so a
card looks the same each time it's drawn and different from anyone else's.
The app's one-accent rule still holds everywhere else: editions are for the
things people post.

**The hand** (`lib/ink.js`, `components/InkLayer.js`): members draw on a card
before they share it. The pen thins as it speeds up, like ink; the marker is a
flat wash; words are set in Newsreader italic; stamps (today's date, ADMIT
ONE) land a little crooked, worn where the ink didn't take; the rubber removes
only what they added. Each edition offers three inks that suit it. This layer
is what keeps every card human: no two come out the same.

## Emails

A note from a person, not a newsletter (`lib/emailTemplates.ts`).

- One picture, always the room, with the headline on the laptop. Never a still.
- One piece of news, one button. Titles in the serif, everything else plain.
- Say what happened first: "Someone else has nominated a video you put
  forward." No hurry, no "don't miss out", nothing to win.
- They read without the picture, as plain text, in the dark and at 375px:
  `node scripts/email-previews.mjs` draws them all.
- We ask once, in a sentence, where someone would want it, and take no for an
  answer.

## Review loop

Before shipping a screen: render it at 1440px and 390px, in light and dark
(`node scripts/screenshots.js 1 all`);
compare it against the references above; read it against the rules and the
voice; fix; repeat. Accessibility is part of the review: AA contrast, a visible
amber focus ring, a keyboard path to every action, and `prefers-reduced-motion`
respected.
