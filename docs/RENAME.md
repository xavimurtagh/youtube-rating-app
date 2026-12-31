# Changing the name

Every place the name lives, so a change is a list to work through rather than a
hunt. Last used on 30 December 2026: Matinee became **Manzara**, Turkish for a
view or scenery (it's said the way it's spelled: man-za-ra).

## 1. In this repo

| Where | What to do | Now |
| --- | --- | --- |
| `lib/brand.js` → `name` | The one that matters. Page titles, masthead, footer, legal pages, share cards, the poll's name, link previews, the calendar file and the export's file name all read it | Manzara |
| `lib/brand.js` → `before` | The old name, said once in the footer. Set it to `null` after a couple of months | Matinee |
| `lib/brand.js` → `contact` | The support address, once the new inbox exists (or set `NEXT_PUBLIC_CONTACT_EMAIL` in Vercel) | Still the old address |
| `public/site.webmanifest` | `name` and `short_name`: what a phone calls the app. `test/brand.test.ts` fails if they don't match `brand.js` | Manzara |
| Icons and favicon | `node scripts/make-icons.js <Letter>`, only if the first letter changes | M: no change |
| `pages/how-it-works.js` | The paragraph about the name | Done |
| `README.md`, `CLAUDE.md`, `docs/DESIGN.md`, `docs/YOUTUBE_API.md`, the top of `styles/globals.css` | Titles and mentions | Done |
| `docs/ROADMAP.md` | Record the decision | Done |
| `test/calendar.test.ts` | The poll's name in the sample | Done |

To check: `git grep -i "<old name>"` should only find this file, the roadmap,
`before`, How it works, the support address and the keys below.

**Leave these alone.** Nobody sees them, and changing them would make browsers
forget people's rooms, ratings and imported history:

- the cookie `matinee_look`;
- anything stored in the browser that starts `matinee_` or `matinee:`;
- the repo's own name and `package.json`.

The link-preview and email pictures (`public/preview*.jpg`, `public/email/`) don't have the name in them.

## 2. Outside the repo

In this order. Keep the old address working throughout: people have links to it.

1. **Check it's free**: the trade mark registers (UK, EU, US), both app stores, the
   domain, and the handles on Instagram, TikTok and YouTube.
2. **Buy the domain and take the handles** before announcing anything.
3. **Vercel**: add the domain to the project beside the old address. Don't remove the
   old one, and don't rename the project until the new address works.
4. **Google Cloud**: add the new address to the sign-in client's origins and redirect
   URIs (`https://<domain>/api/auth/callback/google`), keeping the old ones. Then
   change the app name, home page, privacy and terms links on the consent screen.
5. **Cloudflare Turnstile**: add the new hostname.
6. **Vercel environment**: set `NEXTAUTH_URL` to the new address and redeploy. Link
   previews, the sitemap and invitations use it from then on. Try signing in.
7. **Google Search Console**: verify the new address, send its sitemap, and use Change
   of address on the old one.
8. **Email**: a new support inbox, forwarded from the old one. Update `contact`. If the
   site sends mail, verify the new domain with Resend and change `MAIL_FROM` in Vercel
   (it holds the name and the address).
9. **Profiles**: Instagram, TikTok, YouTube and the donation page: name, handle, link
   and picture. Keep `?utm_source=` on each link.
10. **Anything already written**: outreach, templates, the YouTube API quota form.

**Changing the address starts browsers afresh.** Accounts and ratings are safe in the
database. What's kept only in the browser doesn't cross over: the room, ratings made
before signing in, and imported watch history. The fewer members there are, the less
that costs, so do it early.
