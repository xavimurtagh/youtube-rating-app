# Roadmap

This file records what's decided and what's next, so any session can pick up from here. When something ships or a decision changes, update it.

## Decided

- **Ratings stay at 1–10.** There's no pairwise "which did you like more?": members decide what they like on the scale. To help ratings stay consistent, we may show your own past scores as anchors ("you gave X a 9"). (Nov 2026)
- **Picks first, then browse freely.** (Nov 2026; replaces "picks, not a feed")
  - Today opens with the day's best picks for you, each with its reason.
  - Members can keep going as long as they like: shelves by length, mood, type and friends, plus Explore, rankings and search.
  - More loads when you ask for it ("Show more"). There's no infinite scroll and no autoplay, and every item still says why it's there.
- **Open to everyone.** There's no invite-only launch or waitlist. The tone is community and collaboration: anyone can nominate, make lists and write reviews. (Nov 2026)
- **Reward taste, never volume.** Counts may appear on a profile as plain facts, but there are no badges, levels, streaks or leaderboards for how much you watch or rate. Recognition comes from others valuing your judgement, for example "Your 9s were loved by 23 people". (Nov 2026)
- **Yes to:**
  - "Our guess", then the reveal;
  - Saved, from anywhere;
  - moods and length filters;
  - taste-match invites;
  - share cards;
  - a yearly recap;
  - categories with rankings. (Nov 2026)
- **The name is Manzara** (30 Dec 2026, the owner's choice): Turkish for a view, like the one from the room's window. `docs/RENAME.md` lists every place it lives, and what's left to do outside the repo. Trade mark, domain and handles still to be checked and bought.
- **Names set aside:** "Match" and "Matinee" are both out.
  - Match Group enforces MATCH hard. Muzmatch lost in the UK courts and became Muzz.
  - "Matinee: Movie & TV Tracker" already exists in our category.
  - Also set aside (Dec 2026): "AVer" ("a ver", let's see), because AVER is a registered trademark for video cameras and AVerMedia sells capture cards to streamers; and "PaTi" ("para ti", for you), because English speakers read it as a person's name and "for you" echoes the infinite feeds we're not.
  - Also set aside (Dec 2026), each already used by a company or app close to ours: Movio, Muse, Momento, Mirada, Mado and Mostra. Another language is fine, but it doesn't avoid a clash by itself.
- **The community score is hidden until you rate**, so the crowd doesn't anchor your score. Signed-out visitors see it.
- **Theme:** a "Lights down / Lights up" switch in the masthead, and Auto in Settings.
- **Quota:** apply early, and stay inside the default allowances until it's granted. See `docs/YOUTUBE_API.md`.
- **The 2026 poll runs longer** (Dec 2026, moved again on 29 December by the owner, so more people can take part): nominations 1 December to 31 January, voting 1 to 28 February, results at noon on 8 March. The masthead shows it until eight weeks after the results.
- **Anyone can take part in the poll from their first visit** (Dec 2026). There's no minimum number of ratings to nominate or vote: a new app should let people try it before asking anything of them. The account-age rule stays, for votes only.
- **Poll rules, filled in while building it** (Nov 2026; the owner can overturn any of these, most are one line in `lib/polls.ts`):
  - Anything published on YouTube in 2026 can be nominated. Dates are UK days (UTC in winter).
  - Each video appears on the ballot once, in the category where most people nominated it (ties go to the earlier category).
  - Nominations count from anyone who joins before they close on 31 January (the owner's decision, Dec 2026: the week's wait is gone). Votes count if the account is a week old at the close (1 March, so votes from accounts made from 22 February don't count).
  - During nominations a nominee shows "On the ballot" or "Needs one more nomination", never who nominated it.
  - The ballot is decided once, when voting opens, and the results are frozen when it closes: a rating changed after the close doesn't count.
  - Members' scores for nominees are sealed on the server from the start of voting until the results, on the watch page too.
  - Results rank by a Bayesian average (prior weight 5, the poll's mean) and show the winner and four runners-up; a nominee needs five counted ratings.
- **The poll has seven categories** (Dec 2026): Comedy, and Music video (for musicians of every size), join the five. Both sit before Short, so a sketch or a music video nominated equally in two categories goes to its own.
- **The account-age rule stays at a week, for nominations and votes alike** (Dec 2026).
- **Analytics** (Dec 2026): Vercel Web Analytics, which uses no cookies, with query strings cut back to the `utm_` tags before anything is sent. New members' tagged link is kept as one word (`User.signupSource`, `lib/source.ts`), and `/admin` shows new members by day and by source.
- **Where visitors stop** (Dec 2026): `/admin` counts arrivals, first ratings, five ratings and sign-in taps by where the visit came from, plus links to rooms sent, opened, matched and returned. They're daily tallies in `UsageCounter`, with no ids and no cookies, cleared after about a month (`lib/steps.ts`). A visit's source is the link's tag, then the app it opened in, then the page before it, which tells Instagram from Facebook even when a link passes through both.
- **Comments wait** (Dec 2026) until there's moderation: reporting, blocking and a way to act on reports. A public text box makes us a user-to-user service under the UK's Online Safety Act. Lists' notes are short, capped, and an admin can take a list down.
- **No calls to action on cards** (Dec 2026). Cards carry the address, small, and nothing like "Make yours": people post things they're proud of, and the app and its design should be the reason anyone signs up. Pages a card links to say what the app is, quietly.
- **The domain must change.** `youtube-rating-app.vercel.app` puts YouTube's name in the address, which YouTube's branding rules don't allow. Rename the Vercel project or, better, use a custom domain, following the order in `docs/RENAME.md`.
- **Search engines get the public pages only** (Dec 2026): the front page is rendered on the server, `/sitemap.xml` lists the fixed pages and the polls, and members' profiles, lists and fives are never listed. Search Console is tied to an address, so it has to be verified again (and told about the move) when the domain changes.
- **Editions are for what people take away** (Dec 2026): the Your five card comes in Programme, Late show, Riso and Cyanotype, and members draw, write and stamp on it. The app itself keeps one look, in light and dark.
- **Members order their nominations** (Dec 2026): favourite first in each category (arrows, or drag on a computer), stored as `PollNomination.rank`. It's the member's own order, for their card and their page; it doesn't weigh on the ballot, which still counts nominations.
- **No video thumbnails on cards** (Dec 2026). A mock with stand-in thumbnails looked like a YouTube sidebar, squeezed the titles and lost the programme look. YouTube's stills can't be drawn into an image to save anyway (the canvas is tainted without CORS, and they're the creators' images, which YouTube's terms let us show only as links to the video). Editions do the job instead: every poll and year card comes in all four prints.
- **The first five minutes** (Dec 2026):
  - Picks begin at five ratings, not ten (`UNLOCK` in `lib/starters.ts`).
  - A shelf of 64 well-known videos (`STARTERS`) is offered one at a time: a tap to rate, or "Haven't seen it". People rating the same videos is also what makes matching work, so edit the list with care. "Haven't seen it" isn't "Not for me": the video can still be suggested later.
  - Visitors can try it before signing in. Their ratings stay in the browser for up to a week and are saved when they sign in, never over a rating they already have.
  - At five the page stays put and offers "See my picks", so nobody is interrupted mid-shelf.
  - Until there are enough members' ratings, hand-picked videos fill the day and say so ("Hand-picked, because you liked the music."). Members' picks always come first.
  - Google refuses sign-in inside TikTok's and Instagram's built-in browsers, so sign-in there offers the way to a real browser, with the ratings carried in the link.
  - `/admin` shows how many newcomers get their picks, and how many rate again in their second week.
- **Tier lists are a kind of list** (Dec 2026), not a separate feature: `List.layout` is `ranked` or `tiers`, and each video on a tier list has a tier, S to D (`ListItem.tier`). They share, save and card like any list. `/lists?new=tiers` opens the form ready for one.
- **Campaign words on links** (Dec 2026): `?utm_campaign=` keeps one word from a fixed set (`lib/source.ts`) beside the source, so `/admin` shows which series of posts brings members, not just which app.
- **No AI summaries or quizzes of videos** (Dec 2026). Summaries would stand in for watching, built from someone else's work; the point is to choose well and then watch.
- **A saved pick stays on Today** (Dec 2026). It shows "Saved", and leaves Saved once it's rated, so there's nothing to tidy up.
- **Picks change every day** (Dec 2026). Each day's five leading picks rest for two weeks before they can lead again, and the day turns at the member's own midnight. Within a day they stay put. Under each: "Seen it", which asks for a score on the spot, and "Not for me", which takes it away for good. "Not for me" isn't a rating, isn't shown to anyone and doesn't affect anyone else's picks.
- **A taste match is about how you both feel, and it's earned** (Dec 2026). It compares scores, not just their ups and downs, so loving what someone else hates is never a match; and it grows with the number of videos shared, so three the same is 60%, not 100%. Below 50% nobody is named as a match. The same score is used on picks, profiles and Your year.
- **Two looks, room and plain** (Dec 2026). The front page opens in the room, playable without an account; the plain look stays, one tap away, and the choice is remembered. Members get the plain Today unless they've chosen or started in the room. Rooms are arranged by choice, never earned by rating or watching.
- **Saved and moods** (Nov 2026):
  - Rating a saved video takes it out of Saved; it's in the diary now.
  - Friends' saves ("Sam saved this too", "You both want to watch") follow the Show activity setting, like ratings.
  - Moods: up to two per person, only after rating; shown and used in filters once three people agree.

## Now

1. **Name.** The owner decides. To rename:
   1. Change `lib/brand.js`, `public/site.webmanifest`, the README and the docs.
   2. Run `node scripts/make-icons.js <Letter>`.
   3. Change the domain and the Google consent screen.
2. **Polls: built, and open from 1 December once deployed.** Still for the owner:
   1. Run `npx prisma db push` (new tables, and `User.googleId`).
   2. Set `ADMIN_EMAILS` in Vercel.
   3. Decide before the ballot freezes on 1 February: whether a member's ratings in a category count only once they've rated three nominees in it.
   4. Turn on Web Analytics for the project in Vercel (Analytics tab); the script is already on every page.
3. **Ordering nominations: built** (Dec 2026). Run `npx prisma db push` for `PollNomination.rank`.
4. **Tier lists and campaign words: built** (Dec 2026). Run `npx prisma db push` for `List.layout`, `ListItem.tier` and `User.signupCampaign` (one push covers this and the line above).
5. **Daily picks, "Seen it" and "Not for me": built** (Dec 2026). Run `npx prisma db push` for `Pick`. Until then picks still arrive, but they don't change from day to day and can't be waved away.
6. **The first five minutes: built** (Dec 2026), with no database change. The shelf stocks itself the first time someone opens the site.
7. **Your room: built** (Dec 2026), with no database change. Next for it: more rooms (the beach is prototyped).
8. **Your five and lists: built** (Dec 2026). Run `npx prisma db push` for `TopPick`, `List`, `ListItem`, `SavedList`, `User.signupSource` and `Video.channelId`.
9. **The moment of delight: prototyped, not built.** A ticket punch on rating, saving and seconding, with a stamp and a projector gate as alternatives. The owner picks one; then it's a small change to `RatingStrip`, `SaveButton` and the poll's Second it.
10. **Security hardening: the code is done** (shared rate limits, YouTube lookup budgets, accounts tied to Google's id, the "are you a person?" check, security.txt, Dependabot and CodeQL). Still for the owner, in settings rather than code:
   - Set `UPSTASH_REDIS_REST_*` (or connect Upstash through Vercel's Marketplace, which sets `KV_REST_API_*`; the code reads either) and the Turnstile keys in Vercel, then redeploy.
   - Replace `NEXTAUTH_SECRET` with a fresh one before launch (everyone is signed out once), turn on two-factor sign-in for every account that runs the site, and set spend alerts wherever a card is on file.
   - Turn on GitHub secret scanning with push protection, Dependabot alerts and security updates, and private vulnerability reporting. Leave CodeQL's "default setup" off: the workflow in `.github/workflows/codeql.yml` replaces it.
   - Then the quota application.

### Polls

Built (Nov 2026): `/polls`, `/polls/[slug]`, `/polls/[slug]/results`, defined in `lib/polls.ts`. The rules filled in while building it are under Decided.

Sharing, built (Dec 2026):
- A link-preview image (`/api/og/poll`) on the poll and results pages.
- Story cards (`components/StoryCard.js`, `components/SharePanel.js`): the poll, your nominations, and one nominee. They're drawn in the browser in the member's theme, then shared with the Web Share API or saved.
- Nominee links that open with that video first: `?nominate=<id>&category=<slug>` during nominations (one tap to second it, with sign-in that returns to the link), and `?v=<id>` on the ballot.
- Save and Share on every nominee, a sign-in button for signed-out visitors, and "Nominate it" in the Android share target.

Next for the poll:
- Square and landscape cards, and winner and runner-up cards for the results.
- A creator page: claim a channel, then see its nominations and cards in one place.
- A one-line "why this one" on nominations, shown on the ballot.
- Ballot filters for length and mood, like Saved.
- In the admin overview (`/admin`, built with new members by day and source), add nominees, videos on the ballot and counted ratings per category, and an export of the results.
- The monthly chart, and themed polls.

"The [Name] Poll: the best of YouTube in 2026". It's modelled on the Goodreads Choice Awards (categories, nominations, then voting), but every vote is an ordinary 1–10 rating, so the poll also fills the recommender with ratings of the same videos.

**Categories to start with:**
- Video essay
- Live performance
- Explainer (science, maths, technology)
- Documentary and long-form
- Short (under 10 minutes)

**Phases:**
1. **Nominations, 1 December to 31 January.** Members nominate up to 3 videos per category, by pasting a link or picking from videos they rated 8 or higher. A video needs 2 nominations to reach the ballot.
2. **Voting, 1 to 28 February.** Members rate the nominees from 1 to 10 on the ballot or on the watch page.
   - A rating given earlier counts too: it's the same Rating row.
   - Running results stay hidden to avoid herding.
3. **Results, noon on 8 March.** Ranked by Bayesian average (prior weight 5, minimum 5 counted ratings), with runners-up, on a public, shareable results page.

**Anti-gaming:**
- Ratings from accounts made in the last week of a phase are saved but don't count towards results. (There's no minimum number of ratings since December 2026.)
- Rate-limit sign-ups.
- Flag sudden bursts of ratings on one video.

**Model** (as built; `prisma/schema.prisma`):
- `Poll`: slug, title, year, `opensAt`, `votingAt`, `closesAt`, `publishedAt`, the eligible publish window, and when the ballot and results were frozen.
- `PollCategory`: `pollId`, slug, title, blurb, order.
- `PollEntry`: `categoryId`, `videoId`, unique on (category, video), with `onBallot` and `removedAt` (an admin took it off).
- `PollNomination`: `userId`, `entryId`, unique on (user, entry).
- `PollResult`: the frozen ranking. Only ids and scores; titles come from `Video`.
- Votes are `Rating` rows. Phase comes from the dates.
- Admins are set by an `ADMIN_EMAILS` env var. They can take entries off the ballot, clear burst flags, and preview results once voting closes.

**Pages:**
- `/polls`
- `/polls/[slug]`: nominate, and the ballot with an inline `RatingStrip`.
- `/polls/[slug]/results`: public, server-rendered, with an Open Graph image.

**Also on this model:** an automatic monthly chart (no ballot), and themed one-off polls.

## Next

### Your five (built Dec 2026)

`/five` (choose, order, a line of your own; the card studio), `/five/[id]` (someone's five, with real thumbnails, and "make yours"), and the five on profiles. Cards: `components/FiveCard.js` (story, post, square), `lib/editions.js` (prints), `lib/ink.js` and `components/InkLayer.js` (pen, marker, words, stamps, rubber). Next: an edition each season; editions for list cards and the profile header; a winner's card for the poll.

### Lists (built Dec 2026)

`/lists` and `/lists/[id]`: make a list, add videos by link or from any video's page ("Add to a list"), reorder, add notes, share a list card, and save other people's public lists. Owners are named only when their profile is public. A list can be a tier list (S to D), with its own card. Next: lists on Explore, lists by topic, and a report button once moderation exists.

### More like this (built Dec 2026)

On the watch page, after you rate a video 8 or more: "You loved it. Want more like it?" Nothing loads until you ask. Then up to six videos that the people who loved it also loved (members who allow their ratings in picks; nobody is named, only how many), topped up with more from the same channel (`lib/similar.ts`, `/api/video/[id]/similar`). Next: the same on Today's picks once there are enough members.

### Creator pages (later; the owner wants this)

A page per channel: members' average across the channel, its best-rated videos here, your ratings, and what people like you rated. Built from members' ratings only, labelled as such (never YouTube's views or subscriber counts). `Video.channelId` is already stored, so it can be keyed on the channel. Later: creators claim their page.

### Taste-match invites (built Dec 2026)

`/visit`: someone sends their room, and a friend rates the same videos and sees how alike their taste is, before signing in. Share, in the room, gives the link and the postcard. The link carries the room, a first name and up to ten ratings after the #, so nothing is stored or sent to us and there's no database change (`lib/visit.ts`). The visitor's ratings are kept like the front page's and saved when they sign in. New members who came this way count as "friend" in `/admin`. The result can be sent back (Dec 2026): a picture, and a link that holds both sets of scores, again only after the #. If the sender is a member with a public profile, the link carries their id too, and whoever came round is offered to follow them after signing in: a tap, never automatic, and by the name on the profile rather than the one in the link. Ideas for later: a room that remembers who's been round, and matching more than two people.

### The rating scale (rebuilt Dec 2026)

Ten bulbs on a wire in the room, with the window's lights following your score; ten rising marks everywhere else. Tap, or slide along and let go. Each score has a word (`lib/scores.ts`), so people mean the same thing by a 7, which taste matching depends on.

### The poll on the front page (rebuilt Dec 2026)

A sentence to finish: "My favourite video essay of 2026 was…". Change the category, paste a link, and the empty frame fills with the video. It needs no account until the poll page asks you to confirm. It starts on a different category each day, so the quiet ones get a turn. In the room look it's a slip of paper on the front of the desk (`components/PollNote.js`). The poll for the name was dropped when the owner chose one.

### Music

Music video is a poll category. Next: a Music filter on Saved and Today (`Video.isMusic` exists but isn't filled in yet: set it from YouTube's category on refresh), and lists for lesser-known musicians, which members' notes can introduce better than any number.

### Coming back (built Dec 2026)

A calendar file of the poll's dates (`/api/polls/[slug]/calendar`), "since you were last here" on Today (from friends' activity, with the last visit kept in the browser), Your five as a first step for new members, and a tip to keep the app on the home screen. 

**Emails** (built 31 December 2026, off until the owner sets up a domain and a mail service). Every one is opt-in, off by default, and can be stopped in one click without signing in.
- **Poll news:** someone else nominated your video too (so it's heading for the ballot), voting is open (with which of yours are on the ballot), and the results.
- **Weekly picks:** three of the day's picks on Friday, each with its reason. Whoever the daily limit leaves out gets theirs on Saturday or Sunday.
- **Where we ask:** by your nominations on the poll page, at the end of the ballot and at the foot of Today, once; and in Settings.
- **How:** `lib/email.ts` has the rules, `lib/emailTemplates.ts` the words, `lib/mailer.ts` sends through Resend, `lib/emailStore.ts` decides who gets what. A daily job sends them (`/api/cron/send-emails`, 16:37 UTC). Nobody is offered emails until `RESEND_API_KEY` and `MAIL_FROM` are set; `/admin` shows what's missing, shows each email, and can send all four to the admin.
- **Not tracked:** no open tracking and no counted links. Links carry `utm_source=email`.
- **Needs:** `npx prisma db push` (two new tables; the rest of the site works without them), a verified domain, and, for members in countries that ask for it, `MAIL_POSTAL_ADDRESS`.

### Saved: watch later, from anywhere

Built (Nov 2026): `/saved` with "Got 20 minutes?", the running-time reel, length and mood filters, sorting, "Sam saved this too" and "You both want to watch" on profiles; Save on the watch page and on every card; paste a link; Android share target (`/share`). Still to do: the iOS Shortcut, the browser extension button, type and topic filters, Takeout's Watch Later import, and a "Got 20 minutes?" shelf on Today.

- **How to save:**
  - a Save button on every video, everywhere;
  - paste a link;
  - share a YouTube link from your phone (Android `share_target` in the manifest; on iOS, a share extension once there's an app);
  - a browser extension button on youtube.com.
- **Model:** `SavedVideo(userId, videoId, savedAt, source)`. Durations come from `videos.list` `contentDetails` and are refreshed under the 30-day rule.
- **Sort and filter:** by length, mood, type, topic and date saved. Seeing a friend save it too ("Sam saved this too"), and "You both want to watch" on a friend's profile.

### "Got 20 minutes?" and other filters

Length and mood are built, on Saved (`lib/saved.ts`, `lib/moods.ts`, the mood tap after rating). Next: type and topic, and the same bar on Today's shelves, Diary, Explore and rankings.

One filter bar, used on Today's shelves, Saved, Diary, Explore and rankings:
- **Length:** under 5 minutes, 5–10, 10–20, 20–45, 45 and over, or "fits in N minutes". (Most of YouTube is under ten minutes, so that band was split in December 2026.)
- **Mood:** calming, cosy, satisfying, funny, nostalgic, moving, thought-provoking, mind-blowing, adventurous, intense, eerie, slow burn. These come from members' one-tap tags after rating, shown as a crowd split ("mostly calming"). Satisfying, nostalgic, adventurous and eerie were added in December 2026.
- **Type:** video essay, documentary, explainer, live performance, interview or podcast, short film, tutorial.
- **Topic:** philosophy, film, history, science, maths, travel, food, music, technology, art and design, nature, politics.
- Type and topic come from member tags plus channel defaults.

### The video page, in order

1. The player.
2. Title, channel (opens its page here), length and year.
3. Rate, with "Our guess: 8" beforehand and "We guessed 8. You gave it 9." afterwards.
4. Save and Share.
5. The reason it's on your list, if it came from your picks.
6. After you rate:
   - the community score and spread;
   - the mood tap;
   - an optional short review.
7. Friends who rated it.
8. Reviews, from people with taste like yours first.
9. Lists it's in, and rankings it appears in ("#4 Video essays, 2026").
10. More from this channel.
11. "People who loved this also loved".
12. Next: your next pick, or a choice of three. Never autoplay.

### Other pages

- **Channel:** best-rated videos, members' average across the channel, your ratings, rated by people like you, and the creator's guest programme.
- **Profile:** four favourites, taste match, recent ratings, lists, reviews and the yearly recap.
- **List:** items with notes and the total running time; Save list.
- **Category ranking:** all-time, this year or this month, with the minimum-ratings rule explained. Each entry shows its score and number of ratings.

### Our guess, then the reveal

- Show the predicted rating only when we're confident: enough similar members have rated it.
- Afterwards, show how close we were.
- The profile shows running accuracy ("within one point 74% of the time").

### Categories and rankings

- Rankings per type and per topic (Top 100 video essays, best travel videos of 2026, under the radar).
- Each uses a Bayesian average with a minimum number of ratings, labelled as members' ratings.
- Creators' own ratings are excluded, and rating bursts are flagged.

### Your year (built Dec 2026)

`/year` (`lib/year.ts`, `/api/year`): your year in ratings, not in hours. YouTube's own Recap counts watching (daily rhythm, "eras", fan status by watch time); ours is about judgement, which is what people post: how many you rated, what kind of rater you were (from your average and how much of the scale you used), your 10s, your hot take (where you and everyone else disagreed most), the ones you called early (loved before most members found them), your channel, month and mood, a taste twin (named only if public, findable and in recommendations), and a nudge to your five and the poll. A card in four prints. If your history is imported, how many videos you watched is counted in the browser only. Today shows a line about it in December and January.

Next:
- A public community year: the members' best-rated of the year, beside the poll.
- Your whole YouTube year from Takeout, read in the browser (the importer already reads the zip). Durations would need cached `videos.list` calls, so only for videos we already hold.
- One tap, where Google allows it: Google's Data Portability API (check its regions and verification cost first).

### Takeout import (eased Dec 2026)

The Import tab has a drawn, four-step guide, and the importer reads the zip as downloaded and Takeout's default HTML as well as JSON, so nobody has to change the format or unzip. The owner may swap the drawings for real screenshots (`public/takeout/`, the `shot` field in `components/TakeoutGuide.js`) and link the video once it's made.

### Badge codes (designed, not built)

Members enter a code to get a badge, for things like supporting the project, finalists in the name poll, or being at a launch event. Never for watching or for how much anyone rates.
- **Model:** `Badge(slug, name, line, art)`; `BadgeCode(id, badgeId, codeHash, usesLeft, expiresAt, createdBy)`, storing only a hash of each code so a database leak can't be redeemed; `UserBadge(userId, badgeId, awardedAt, via)`.
- **Redeem:** `/redeem` and `POST /api/badges/redeem`: signed in, behind the person check and a tight rate limit (codes are guessable otherwise), constant-time comparison, one badge per member, and a generic "That code didn't work" for every failure.
- **Codes:** made in `/admin`, long and random (at least 10 characters from an alphabet without lookalikes), single-use for supporters, multi-use with a cap and an expiry for events.
- **Shown:** on profiles, following the privacy flags; a supporter can hide theirs. Supporter badges could later be issued automatically from the support platform's webhook instead of by code.

### Poll categories, possibly next year

- **Hidden gem:** a great video from a channel under a size we choose. It fits the aim of rewarding smaller channels best, but needs a size rule that doesn't use YouTube's subscriber counts as a score (it could use how many members had rated the channel before).
- Also suggested: Debut (a channel's first year), and Collaboration.

### Taste-match invites and share cards

- **Invite:** built as `/visit` (see above), with the result sent back and following the sender.
- **Share cards:** proper link previews (Open Graph images) for profiles, videos, lists and polls, plus story-sized cards for ratings, taste match, ballots and the recap. The poll's are built (see Polls); reuse `StoryCard` and the `/api/og/poll` pattern for the rest.
- **Card editions (proposed):** a few art-directed palettes for share cards, then profile headers, with a new one each season. The app itself keeps one look, in light and dark.
- **Public pages:** profiles (when public), videos, lists and polls render on the server without sign-in.

### Platforms

1. Web app now, installable as a PWA, with Android share-to-save.
2. A browser extension at about 1,000 members (Chrome, Edge, Firefox, Safari): rate, save and see members' score on youtube.com, beside the player, never over it.
3. Native iOS and Android once retention holds. The first reasons for native apps are the iOS share extension (save or rate from the YouTube app) and a "today's pick" widget.

### Security, next round

- Follow requests for private profiles. This needs a decision first: today a private profile shows nobody anything, and approved followers would change that.
- A stricter Content Security Policy with nonces.
- Done in Dec 2026: Next.js 16 and React 19 (14 was out of support), the latest NextAuth v4, ESLint 9 and Vitest 4, checked screen by screen against the old version. What `npm audit` still lists is in Prisma's command-line tool, which isn't served: a newer major version of Prisma clears it. The poll's preview image (`/api/og/poll`) uses the edge runtime, which Next now calls deprecated: move it to Node before Next 17.
- Pin the CI actions to exact commit SHAs (Dependabot then keeps them current).
- An AI security review on every pull request, and a professional test once there's revenue.

## Later

- Short reviews and member lists, with moderation tools (report, block).
- "Best moment" timestamps: members pin the moment that made a video, and long videos get a "start here" hint.
- Following channels inside the app, to get their best-rated new uploads rather than every upload.
- A private "send to a friend" link for one video, for members with private profiles.
- Friends' nominations on profiles, following the privacy flags.
- Cookieless analytics, to see where new members come from. Update `/privacy` and the CSP in `next.config.js` first.
- Credit for taste: "your 9s were loved by 23 people", and early-pick credit based on members' ratings.
- A paid tier for extra features (deeper stats, more filters). Never charge for playback.

## Not doing

- Pairwise ranking.
- An invite-only or waitlist launch.
- Streaks, badges, levels or leaderboards for watching or rating volume. YouTube's policies forbid incentives to watch, and it's against the product's aim.
- Scores or rankings built from YouTube views or likes.
- Autoplay, or infinite scroll.
