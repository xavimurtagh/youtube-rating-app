// Brand constants. Change the name here and it changes across the app; the
// few other places it's written are listed in docs/RENAME.md.
// YouTube's branding rules don't allow "YouTube" or "YT" in an app's name or
// domain, though the app may say it works with YouTube.
const name = 'Manzara';

export const BRAND = {
  name,
  // The last name, said once in the footer so nobody thinks they're lost. Null to stop.
  before: 'Matinee',
  title: `${name} — videos worth your time, and why`,
  description:
    'Rate what you watch on YouTube, see what your friends are loving, and get a few picks a day, each with the reason it was chosen.',
  disclaimer: `${name} works with YouTube. It is not affiliated with or endorsed by YouTube or Google.`,
  // The support address, shown on the privacy, terms, security and How it works
  // pages and in security.txt. NEXT_PUBLIC_CONTACT_EMAIL overrides it.
  contact: process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'matinee.creator@gmail.com',
  supportUrl: 'https://liberapay.com/xavstermur/donate',
};
