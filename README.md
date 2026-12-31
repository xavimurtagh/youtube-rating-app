# Manzara

Videos worth your time, and the reasons why. Rate what you watch on YouTube, see
what your friends are loving, and get a few picks a day from people with taste
like yours, each with a plain-language reason. Videos play inside the app
through YouTube's official embedded player.

> The name is set in `lib/brand.js`; [docs/RENAME.md](docs/RENAME.md) lists everywhere
> else it lives. YouTube's branding guidelines don't allow "YouTube" or "YT"
> in an app's name or domain, though an app may say it works with YouTube.

Docs: [design guide](docs/DESIGN.md) · [YouTube API use and quota](docs/YOUTUBE_API.md) ·
[roadmap](docs/ROADMAP.md) · [notes for Claude sessions](CLAUDE.md)

## What's in it

- **Today** — a finite daily programme: a main feature, "Also showing", and the
  rest of the bill, each with its reason. Below five ratings it becomes a
  cold-start page: a shelf of well-known videos to rate one at a time, and your
  imported watch history if you have one. Visitors can try the shelf before
  signing in, and their ratings are kept.
- **The screening room** (`/watch/[id]`) — YouTube's unmodified player, your
  rating, the community's score and spread, and why the video was picked. When a
  video ends, the rating prompt appears beside the player, never over it.
- **Diary** — everything you've rated by date or by score; rate your imported
  history; import Google Takeout (read in the browser, never uploaded).
- **Saved** (`/saved`) — watch later, from anywhere: Save on every video, paste
  a link, or share from the YouTube app on Android. "Got 20 minutes?" picks the
  best fit; filter by length and by mood (members' one-tap moods after rating).
- **The poll** (`/polls`) — the year's best, chosen by members: nominate up to
  three per category, then rate the nominees. Every vote is a rating; scores
  stay sealed until the results.
- **Your five** (`/five`) — five videos and five creators in order, with a line
  of your own, and a card to share in four prints (Programme, Late show, Riso,
  Cyanotype) that you can draw, write and stamp on before you post it.
- **Lists** (`/lists`) — make lists for a mood, a person or a rainy Sunday;
  share them, or save someone else's. "Add to a list" is on every video.
- **People and profiles** — follow people, see their five, their lists, their
  favourites and rating spread, and your taste match with them.
- **Settings** — privacy controls enforced server-side, theme, export, delete.
- **Emails** — opt-in and off by default: news of the poll, and three picks each
  Friday with their reasons. One click stops them.
- **How it works** — the recommendation method, stated plainly.

## Design system

One stylesheet (`styles/globals.css`). Newsreader for voice, Schibsted Grotesk
for interface, IBM Plex Mono for figures, all self-hosted. Warm paper and ink
with a dark "screening room" mode, one accent (projector amber) reserved for
ratings and focus, hairlines instead of boxes, and no shadows, gradients or
emoji. The rating control is a strip of ten film-sprocket marks.

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <your-repo-url>
cd youtube-rating-app
```

2. Install dependencies:
```bash
npm install
```

3. Configure environment variables — copy `.env.example` to `.env` and fill in
   the values (see the table under [Privacy & Security](#privacy--security)).

4. Set up the database (PostgreSQL):
```bash
npx prisma generate   # generate the Prisma client
npx prisma db push    # create/update tables to match prisma/schema.prisma
```

5. Run the development server:
```bash
npm run dev
```

6. Open [http://localhost:3000](http://localhost:3000) in your browser

> After changing `prisma/schema.prisma`, re-run `npx prisma db push` (this
> project uses `db push` rather than a migrations history).

## Testing

```bash
npm test         # run the Vitest unit tests once
npm run test:watch
npm run typecheck # tsc --noEmit
npm run lint
```

CI (GitHub Actions, `.github/workflows/ci.yml`) runs lint, typecheck, tests and
a production build on every push to `main` and on pull requests.

For design review, `node scripts/screenshots.js 1 all` renders every main
screen with sample data (all API calls are mocked) while `npm run dev -- -p 3123`
is running. Screenshots land in `.screenshots/`.

## Deployment

### Vercel (Recommended)

1. Connect your GitHub repository to Vercel
2. Add the environment variables below, including `CRON_SECRET`
3. Deploy. `vercel.json` schedules the daily job that refreshes stored YouTube
   data (`/api/cron/refresh-videos`), which YouTube's 30-day rule requires

### Manual Deployment

```bash
npm run build
npm run start
```

## Using Google Takeout

1. Go to [Google Takeout](https://takeout.google.com)
2. Select "YouTube and YouTube Music"
3. Choose "history" in the YouTube data options
4. Select JSON format
5. Download your archive
6. Extract and upload the "watch-history.json" file to the app

## Project Structure

```
components/   UI: Layout (masthead/footer), Today, Landing, Entry, Still,
              RatingStrip, Score, Player, Avatar, Toast
contexts/     LibraryContext — ratings (DB is the source of truth), imported
              history, the single rating write path
lib/          recommend.ts (pure, tested recommender), validation, rateLimit,
              format (reasons, dates), brand, auth, prisma
pages/        today (/), watch/[id], search, diary, people, profile/[id],
              settings, how-it-works, rate (bookmarklet popup)
pages/api/    rate, recommendations, community, my-ratings, me, profile,
              privacy, feed, follow, favorites, video-details, youtube/search
prisma/       schema.prisma (apply with `npx prisma db push`)
styles/       globals.css — the whole design system
test/         Vitest unit tests
```

## Privacy & Security

- Sign-in uses Google OAuth — the app never sees or stores your password
- Your **imported Google Takeout watch history is processed in your browser** and is not uploaded
- **Account data you create — ratings, favorites, and follows — is stored server-side** in a PostgreSQL database, tied to your Google account, so it can sync across devices and power the social and recommendation features
- You can export your local data or permanently delete your server-side data at any time from the Privacy Dashboard
- Security headers and the Content Security Policy are configured in `next.config.js`; see [SECURITY.md](SECURITY.md) for reporting problems and [docs/INCIDENT.md](docs/INCIDENT.md) for what to do on a bad day

### Environment variables

Copy `.env.example` to `.env` and fill in the values:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (Prisma) |
| `NEXTAUTH_SECRET` | Secret used to encrypt NextAuth session tokens |
| `NEXTAUTH_URL` | Base URL of the app (e.g. `http://localhost:3000`) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth credentials |
| `YOUTUBE_API_KEY` | Server-side YouTube Data API key (video details and search) |
| `CRON_SECRET` | Shared secret for the daily jobs: the refresh and the emails (Vercel sends it automatically) |
| `RESEND_API_KEY`, `MAIL_FROM` | Optional: sending the opt-in emails through Resend. Nobody is offered emails without them |
| `MAIL_POSTAL_ADDRESS`, `MAIL_DAILY` | Optional: an address for the foot of each email, and the most to send in a day (default 100) |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Optional. Overrides the support address in `lib/brand.js`, shown on the privacy, terms, security and How it works pages and in `/.well-known/security.txt` |
| `GOOGLE_SITE_VERIFICATION` | Optional. The code (or whole tag) from Google Search Console's "HTML tag" method |
| `ADMIN_EMAILS` | Comma-separated admins, who can take poll entries off the ballot |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Recommended. Rate limits shared by every server instance |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Recommended. The "are you a person?" check on new accounts and rating bursts |
| `YOUTUBE_SEARCH_DAILY_CALLS` | Optional. Searches allowed per day across everyone (default 90) |
| `YOUTUBE_LOOKUPS_PER_MEMBER` / `YOUTUBE_LOOKUPS_DAILY` | Optional. `videos.list` calls per member and site-wide per day (400 / 8,000) |

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is open source and available under the MIT License.
