# CLAUDE.md

This is the context for Claude sessions working on this repo.
- Before any UI work, read `docs/DESIGN.md`.
- Before touching anything that calls YouTube or stores its data, read `docs/YOUTUBE_API.md`.
- For what's decided and what's next, read `docs/ROADMAP.md`.

## What this is

A social rating site for YouTube videos. It's called **Manzara**, set in `lib/brand.js`; `docs/RENAME.md` lists everywhere the name lives. It was Matinee until the end of 2026, and stored keys (`matinee_look` and others) keep that name on purpose.
- Members rate videos from 1 to 10 and follow friends.
- Each day they get a few picks, each with a plain-language reason, such as "Sam, your 82% taste match, gave it a 9".
- Videos play in YouTube's embedded player inside the app.
- Picks come first; members can then browse as long as they like. More loads only when asked for: no autoplay and no infinite scroll, and every item says why it's there.

## Stack and commands

- **Stack:** Next.js 16 (Pages Router), React 19, NextAuth v4 (Google, JWT sessions), Prisma 6 with Postgres, next-themes, Vitest 4, ESLint 9 (`eslint.config.mjs`).
- **Everyday commands:** `npm ci`, `npm run dev`, `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.
- **Schema changes:** edit `prisma/schema.prisma`, then run `npx prisma db push` (there's no migrations folder) and `npx prisma generate`. Tell the owner whenever a change needs a `db push`.
- **Design review:**
  - Set the same `NEXTAUTH_SECRET` (any value) for both commands: the home page reads the session on the server, so the script signs in with a real cookie.
  - Run `npm run dev -- -p 3123`, then `node scripts/screenshots.js 1 all` (or a comma-separated list of scenarios).
  - Every `/api` call is mocked with sample data, and the output goes to `.screenshots/`.
  - Scenarios can set a fake date (`clock`), so the poll can be shown in each phase. `SHOTS_FULL=1` captures phone scenarios full-length.
  - Look at the shots before calling UI work done.
  - The run warns `WIDER than the screen` when a page overflows: phones then open it zoomed in. Check narrow phones too: `SHOTS_DEVICE="Galaxy S8"` (360px) or `SHOTS_DEVICE="iPhone SE"` (320px).
- **Link-preview pictures:** `node scripts/make-previews.js` (dev server running) paints `public/preview.jpg` and `public/preview-visit.jpg` with the room's engine.
- **Emails:** `node scripts/email-previews.mjs` draws every email, light and dark, into `.screenshots/`, with its text version (no server needed). Their pictures come from `node scripts/make-previews.js email/`.
- **Icons:** `node scripts/make-icons.js <Letter>` regenerates every icon size and the favicon.
- **Claude's cloud sandbox:** the Prisma engine download is blocked there.
  - Install with `npm ci --ignore-scripts`. If `npm install` fails with "reading 'edgesOut'" (a bug in npm 10), use `npx npm@11 install`; the lockfile works with either.
  - Then run `npx prisma generate --no-engine`. It builds the client's types without the engine, so `npm run typecheck` and `npx next build` check the real database types, as CI does.

## Map

- `pages/`:
  - `index`: shows the landing page, or Today when signed in (decided on the server, so search engines get the real page). Both come in two looks, room and plain: `props.look`, from the `matinee_look` cookie; visitors start in the room, members in the plain look.
  - `visit`: a friend's room, from the link they sent (`lib/visit.ts`): rate the same videos blind, then see the taste match, and send it back. No account needed; everything is after the # and never reaches the server. A link that holds a result shows that instead (`VisitResult`).
  - `watch/[id]`, `search`, `people`, `settings`, `how-it-works`, `privacy`, `terms`, `security`.
  - `saved`: watch later, with "Got 20 minutes?", the reel, and length and mood filters. `share`: the Android share target.
  - `five` (your five: choose, order, notes, and the card studio), `five/[id]` (someone's five, public profiles only).
  - `lists`, `lists/[id]`: make, share and save lists, ranked or as tier lists (S to D; `?new=tiers` opens the form for one). `admin`: where visitors stop, how friends' rooms do, and new members by day and by source (admins only).
  - `polls`, `polls/[slug]` (nominations, then the ballot), `polls/[slug]/results` (public, server-rendered).
    - `?nominate=<id>&category=<slug>` opens one video above the hero, ready to second (signed-out visitors sign in and come back to it). `?v=<id>` points at a nominee on the ballot.
  - `diary`: tabs for rated, history and import.
  - `profile/[id]`: `me` works as the id.
  - `rate`: the bookmarklet popup.
  - `stop-emails`: from the foot of an email; works signed out, and asks before it stops anything.
  - `year`: your year in ratings (`?y=2026`), with its card.
- `pages/api/`:
  - `rate`, `my-ratings`, `recommendations` (`?day=`, the member's date), `picks` ("Seen it" and "Not for me"), `community`, `feed`, `favorites`, `privacy`, `profile/[id]`, `me`.
  - `saved`, `moods`, `polls/[slug]` (plus `nominate`, `moderate`, `results`), `human` (the Turnstile pass), `security-txt`, `robots`, `sitemap`.
  - `og/poll`: the poll's link-preview image (edge runtime, `next/og`, fonts from `@fontsource`). `polls/[slug]/calendar`: the poll's dates as an .ics file.
  - `five` (GET `?user=`, PUT), `five/candidates`; `lists` (plus `[id]`, `[id]/items`, `[id]/save`); `signup-source`; `step` (adds one to a tally of how far visitors get); `admin/overview`.
  - `starters`: the starter shelf (GET, open to visitors) and saving what someone rated before signing in (POST).
  - `follow`, `followers`, `following`, `users/search`, `year`.
  - `video-details`, `video/[id]/stats`, `video/[id]/similar` (more like this, after you love a video).
  - `youtube/search`: cached and on a budget.
  - `cron/refresh-videos`: the daily refresh that enforces the 30-day rule. `cron/send-emails`: the day's emails.
  - `email` (which emails a member wants), `email/stop` (POST only, with a signed link; mail apps call it too), `admin/emails` (see each email, or send yourself all four).
  - `clear-all-data`: deletes the account.
- `components/`:
  - `PollNote`: the poll on the front page and Today, a sentence to finish ("My favourite video essay of 2026 was…"), as a paper slip in the room look.
  - `Layout`: masthead, `LightsToggle`, footer, `Consent`, `SignInPrompt`.
  - `Today`, `Landing`, `Legal`.
  - `Entry`: `FeatureEntry`, `CardEntry`, `RowEntry`, `FriendEntry`.
  - `Shelf` (well-known videos to rate, one at a time, on the front page and a newcomer's Today; `Progress`), `AppBrowser` (the way out of TikTok's and Instagram's built-in browsers, where Google refuses sign-in).
  - `Room` (the room: laptop, dock, wall, tools), used by `RoomShelf` (the starter shelf in it, through `Shelf`'s `useShelf`) and Today's `RoomPicks`; `RoomFilm` (pressing play), `RoomKeys`, `RoomMaker`, `RoomCard` (Share: the link to your room, and the postcard). `Visit`: someone else's room; `ResultCard` sends the match back, `VisitResult` shows one that was sent, `FollowHost` offers to follow them once signed in. `SendCard`: the dialog both cards use.
  - `room/`: the engine, no React in it: `stage.js` (WebGL, loaded on its own), `shaders.js`, `sleeve.js`, `postcard.js`, `sound.js`, `project.js`; `scene.json` says where things stand in the pictures in `public/room/`.
  - `PickActions`: "Seen it" (rate it on the spot) and "Not for me", under every suggestion.
  - `Player`, `RatingStrip` (with `Meter`; `useScale` is how choosing a score works, there and in the room's `RoomKeys`), `Score` (with `Histogram`), `Still`, `Avatar`, `Toast`.
  - `SaveButton`, `MoodTap`, `Poll` (phase line, nomination slots, ballot, results, `nomineeLink`), `Human` (the "are you a person?" check and `useSignIn`).
  - `StoryCard` (1080 × 1920 cards drawn on a canvas, including lists and your year, in any edition), `SharePanel` (the card, its print, Web Share or save, and the link), `SocialMeta` (a page's link-preview tags; the defaults are keyed in `_app`).
  - `FiveCard` (the five's card in three sizes and four prints), `FiveStudio` (its options, sharing and drawing tools), `InkLayer` (pen, marker, words, stamps, rubber), `AddToList`, `Similar` (more like this), `TakeoutGuide` (the drawn import steps), `Return` (since you were last here, the five nudge, the home-screen tip), `EmailAsk` (a quiet offer of an email, by nominations and at the end of Today), `Analytics` (Vercel Web Analytics, counting arrivals, and the sign-up source).
- `contexts/LibraryContext.js`: the client's view of your ratings.
  - The database is the source of truth.
  - localStorage holds only the imported Takeout history and a cache.
- `contexts/LookContext.js`: `useLook`, room or plain (null on pages with one look).
- `lib/`:
  - `recommend.ts`: `tasteMatch` (the one match score, for picks, profiles and your year), user-to-user picks weighted by it, structured `because` reasons, and Bayesian community favourites.
  - `recommendStore.ts`: `recommendFor`, everything we could suggest to a member, for Today and the weekly email.
  - `picks.ts` (rules, client-safe), `pickStore.ts`: the day's picks. They change daily, stay put within a day, and never repeat what was rated or waved away.
  - `starters.ts` (the shelf's ids, `UNLOCK`: ratings needed for picks, what's asked next, hand-picked suggestions; client-safe), `starterStore.ts`; `trial.js` (ratings made before signing in, kept in the browser); `appBrowser.ts`; `firstWeeks.ts` (newcomers, for `/admin`).
  - `scores.ts`: what each score from 1 to 10 says ("Really good").
  - `format.js`: `describeReason`, `withArticle` ("an 8"), and dates.
  - `quota.ts`: the search and lookup budgets, and Pacific-day helpers. `budget.ts`: atomic daily counters, `spendLookup`.
  - `videoCache.js`: per-tab video cache and today's pick order.
  - `brand.js`: name, disclaimer, contact. `site.js`: `siteOrigin()`, the public address for links and previews (`NEXTAUTH_URL`, else Vercel's production URL).
  - `polls.ts`: poll definitions, phases, eligibility, the ballot and results maths, a member's nomination order (client-safe). `pollStore.ts`, `pollView.ts`: the database side.
  - `saved.ts`, `moods.ts`: filters, "Got N minutes?", the crowd's moods (client-safe).
  - `five.ts` (rules, client-safe), `fiveStore.ts`; `lists.ts` (rules, client-safe), `listStore.ts`; `editions.js` (print styles for cards) and `ink.js` (what members draw); `source.ts` (sign-up sources and campaign words); `steps.ts` (how far visitors get, where a visit came from; client-safe) and `stepCount.js` (counting it in the browser); `calendar.ts` (.ics); `year.ts` (your year: rater type, hot take, early calls).
  - `room.ts` (what a room can be, sleeves, how it's packed in a link; client-safe), `roomKeep.js` (the room and the look, kept in the browser), `visit.ts` (what a shared room's link and a result hold, comparing two people, and the match in words; client-safe).
  - `searchPages.ts`: what search engines are told (`/robots.txt`, `/sitemap.xml`, the Google verification code). Members' pages are never listed.
  - `email.ts` (which emails there are, and when; client-safe), `emailTemplates.ts` (their words and HTML), `emailSamples.ts`, `mailer.ts` (Resend, and the signed stop links), `emailStore.ts` (what members asked for, and the daily run, which writes each email down before sending it so nothing goes twice).
  - `account.ts`: which account a Google sign-in belongs to. `human.ts`: Turnstile and signed passes. `rateLimit.ts`: limits shared through Upstash Redis. `flags.ts`: rating bursts. `admin.ts`.
- `styles/globals.css`: the whole design system, with tokens at the top and both themes. `styles/room.css`: the room, and nothing else. There are no CSS modules and no Tailwind.
- `test/`: Vitest unit tests for the recommender, daily picks, formatting, quota, budgets, Takeout parsing (JSON and HTML), your year, rate limiting, validation, polls, Saved, moods, accounts and the human check.

## Rules that matter

**Design** (full guide in `docs/DESIGN.md`)
- These are the plain look's rules, which every page follows. The room (front page and Today) has its own: see "The room" in the guide.
- Use three typefaces: Newsreader, Schibsted Grotesk and IBM Plex Mono.
- Use one accent colour (amber), and hairlines instead of boxes.
- No shadows, gradients or emoji. Use the tokens only, and check both themes.
- Share cards and link previews are typographic: never draw a YouTube still into one.
- Editions (`lib/editions.js`) are for shareable cards only; apart from the room, the app keeps one look in light and dark.
- Less is more:
  - Give each card one job and at most one number.
  - Don't scatter uppercase labels.
  - Hide what isn't needed until it is: for example, the community score appears after you rate.
- Write copy that's warm, plain and short, the way a person would say it: "Saved. You gave it an 8."

**YouTube** (details in `docs/YOUTUBE_API.md`)
- Never put "YouTube", "YT" or similar in the product name, logo or domain.
- Stored YouTube data must be refreshed or deleted within 30 days.
  - The cron job handles the `Video` table.
  - Don't copy titles or other YouTube data into other tables.
- Don't build derived metrics from YouTube data: no views or likes in scores or rankings.
- Label our scores as members' ratings.
- Never reward watching: no streaks, badges or rewards for views.
- Never gate playback, and never modify or overlay the player.
- Quota:
  - `search.list` has its own bucket of about 100 calls a day.
  - `videos.list` costs 1 unit per 50 ids.
  - Batch calls, cache results, and prefer data we already hold.

**Privacy**
- Enforce the four privacy flags on the server: `discoverable`, `publicProfile`, `showActivity`, `allowRecommendations`.
- Imported Takeout history stays in the browser.
- Saves and moods follow the same flags: friends' saves only from public profiles with Show activity on; moods only as a crowd of three or more.
- Emails are opt-in, off by default, with a one-click stop in each one. Don't add open or click tracking, and don't put a member's name or score in one that the site itself wouldn't show them.
- If what's collected or shared changes, update `/privacy`.

**Security**
- Accounts are matched on Google's permanent id (`User.googleId`), never on the email address alone (`lib/account.ts`).
- Never write video metadata sent by a browser onto a shared `Video` row; create rows with `ensureVideo` (`lib/videos.ts`), which spends one of the member's daily lookups.
- Validate every video id with `cleanVideoId`, cap every string, and return generic error messages (log the detail).
- Every write route sits behind `proxy.ts` (same-origin check) and a rate limit (`await enforceRateLimit`, shared across instances when Upstash is configured); anything that spends YouTube quota needs a signed-in member and a budget (`lib/budget.ts`).
- New accounts and rating bursts go through the human check when Turnstile is configured (`lib/human.ts`).
- Poll nominees' scores are sealed on the server until the results (`sealedFor` in `lib/pollStore.ts`); never show running results.
- Private profiles: never named or scored in pick reasons, no activity in feeds, no follower lists, and their public lists say "a member". Fives are public only on public profiles.
- Security headers and the CSP live in `next.config.js`; test new third-party hosts against them.

## Working conventions

- Work on the branch the session gives you, and commit with clear messages.
- Don't open pull requests unless asked.
- The repo is public, so keep business strategy and personal details out of it.
- When a decision is made or a roadmap item ships, update `docs/ROADMAP.md`.
