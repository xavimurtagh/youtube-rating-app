import Link from 'next/link';
import { LegalPage, Contact, LINKS } from '../components/Legal';
import { BRAND } from '../lib/brand';

const n = BRAND.name;

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy"
      updated="31 December 2026"
      intro={`What ${n} keeps, why, and how to remove it. In short: we keep what you choose to add, we never see your password, your imported watch history stays in your browser, and you can delete everything at any time.`}
    >
      <section>
        <h2 className="h3">What we collect</h2>
        <ul>
          <li>
            <strong>When you sign in with Google:</strong> your name, email address, profile picture and Google’s id
            for your account. Your account here is tied to that id rather than to your email address, so if an
            address ever changes hands, the new owner can’t get into your account. We never see your Google password,
            and we don’t ask for access to your YouTube account.
          </li>
          <li>
            <strong>What you do here:</strong> your ratings, favourites, your five (the videos and creators you
            choose, with any notes), the lists you make and save, the videos you save for later, the moods you tap
            after rating, which videos we’ve suggested to you and any you marked “Seen it” or “Not for me”, your poll
            nominations, the people you follow, your bio if you write one, and your privacy
            settings.
          </li>
          <li>
            <strong>Emails, if you ask for them:</strong> which kinds you turned on and when, and a note of which ones
            we’ve sent you, so nothing arrives twice. They’re all off until you turn them on. We don’t track whether you
            open them; links in them say only that you came from an email.
          </li>
          <li>
            <strong>Where you joined from:</strong> when you make an account we note where you came from, as one word
            such as “tiktok”. We take it from the link, or from the app or page you opened it in. If the link says
            which kind of post it was in, we note that too, as another word such as “tier”. It helps us learn which
            places and posts bring people here, and it’s never shown to anyone.
          </li>
          <li>
            <strong>Counting visits:</strong> Vercel Web Analytics counts page views, which pages, and roughly where
            visits come from. It uses no cookies, stores nothing in your browser, and doesn’t keep your IP address.
            Before anything is sent, we remove the details from each address, such as which video or list it points
            to.
          </li>
          <li>
            <strong>Counting steps:</strong> so we can see where people get stuck, we add one to a daily tally when a
            visitor arrives, rates a video, rates five or taps sign in, and when someone sends or opens a link to a
            room. The tally holds the step, the day and that one word for where the visit came from, and nothing about
            who. Your browser remembers what it has counted until you close the tab. We delete the tallies after about a
            month.
          </li>
          <li>
            <strong>Only in your browser:</strong> if you import your watch history from Google Takeout, the file is
            read on your device and the list stays in your browser’s storage. It is not uploaded. When you rate one of
            those videos, that rating is saved to your account like any other.
          </li>
          <li>
            <strong>Before you sign in:</strong> if you rate a few videos on the front page, those ratings stay in your
            browser. Sign in within a week and they’re saved to your account; otherwise they’re forgotten. If you move
            from an app’s built-in browser to your own, they travel in the part of the link that is never sent to us, and
            so do your room’s colour, view and things.
          </li>
          <li>
            <strong>When you share your room:</strong> the link itself holds how the room looks, the name you put on it
            and up to ten of your ratings, and anyone who has the link can see them. If you’re signed in and your profile
            is public, it also holds your account’s id, so friends can follow you. All of this is in the part of the link
            that is never sent to us, so we don’t keep a copy and can’t take it back. A friend who opens it rates videos in
            their own browser, as above, and you only find out what they said if they send you the result. That link holds
            both sets of ratings and both names, in the same way.
          </li>
          <li>
            <strong>Basic logs and limits:</strong> our hosting provider keeps short-lived server logs, such as IP
            addresses, to run the service and prevent abuse. To stop anyone flooding the site we also keep
            short-lived counters (for example, how many requests came from one address in the last minute); the
            names of those counters are scrambled, so they don’t contain your address or account.
          </li>
          <li>
            <strong>“Are you a person?” checks:</strong> when you create an account, or rate a lot of videos very
            quickly, Cloudflare Turnstile may check that you’re not an automated script. Cloudflare sees technical
            details such as your IP address and browser to do this, as described in Cloudflare’s privacy policy.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="h3">How we use it</h2>
        <ul>
          <li>To show your diary, profile and ratings, as your privacy settings allow.</li>
          <li>
            To choose picks. With personalised recommendations on, your ratings help choose picks for you and for
            people with similar taste. If your profile is public, they may see your name and score as the reason
            for a pick (for example, “Sam, your 82% taste match, gave it a 9”); if it’s private, you appear only as
            “someone with similar taste”, without your score. Turn recommendations off in Settings and your ratings
            are left out.
          </li>
          <li>
            To make your picks change each day, and to stop suggesting what you’ve waved away. Only you are affected:
            “Not for me” isn’t a rating, and nobody else sees it.
          </li>
          <li>
            For your year in ratings (Your year), which only you can see: it’s built from your own ratings and moods,
            compared with members’ ratings as a crowd, without names. It may name a taste twin, a member whose ratings
            were most like yours, but only someone whose profile is public and findable and who has recommendations
            on. If your watch history is imported, how many videos you watched that year is counted in your browser
            and never sent to us.
          </li>
          <li>
            To show people who follow you what you’ve rated highly and what you’ve saved (“Sam saved this too”), if
            Show activity is on and your profile is public.
          </li>
          <li>
            To send the emails you’ve asked for: news of the poll, or three picks a week chosen the way your picks here
            are. Your name is only used to say hello. Each email has a link that stops it, and so does Settings.
          </li>
          <li>
            Your five appears on your profile if your profile is public. A list you mark public can be opened by
            anyone with its link, and shows your name only if your profile is public; a private list is yours alone.
            When someone saves your list, they see it in their lists; you see how many people saved it, not who.
          </li>
          <li>
            Moods you tap are shown only as part of a crowd (“Mostly calming”), once at least three people agree, and
            never with your name. Poll nominations are counted, never shown with names, and poll votes are your
            ordinary ratings.
          </li>
          <li>
            We don’t sell your data or use it for advertising. Videos play in YouTube’s player, which may show
            YouTube’s own ads.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="h3">YouTube and Google</h2>
        <p>
          {n} uses YouTube API Services to look up video details and to search. Videos play in YouTube’s embedded
          player, in its privacy-enhanced mode. When you play a video, YouTube may collect information as described
          in the{' '}
          <a className="link" href={LINKS.googlePrivacy} target="_blank" rel="noopener noreferrer">
            Google Privacy Policy
          </a>
          . Using {n} also means agreeing to the{' '}
          <a className="link" href={LINKS.youtubeTerms} target="_blank" rel="noopener noreferrer">
            YouTube Terms of Service
          </a>
          .
        </p>
        <p>
          You can remove {n}’s access to your Google account at any time from your{' '}
          <a className="link" href={LINKS.googlePermissions} target="_blank" rel="noopener noreferrer">
            Google account’s security settings
          </a>
          .
        </p>
      </section>

      <section>
        <h2 className="h3">Cookies and storage</h2>
        <p>
          We use a few essential cookies to keep you signed in, one to remember whether you chose the room or the plain
          look, and none for advertising or tracking. Your browser’s storage keeps your theme, how you arranged your room
          and the name you gave it, any history you imported, which of our starter videos you said you hadn’t seen, a cache of video details so pages load faster, and
          when you last visited, so Today can say what friends rated while you were away. None of it leaves your
          browser.
        </p>
      </section>

      <section>
        <h2 className="h3">Who else handles it</h2>
        <p>
          Our hosting and database providers store your data for us, and a cache provider keeps the short-lived
          counters described above. Vercel, our host, also counts visits as described above. Google handles
          sign-in, YouTube serves the videos and their details, and Cloudflare runs the “are you a person?” check. If you
          turn on emails, Resend delivers them, so it handles your address and what those emails say.
          Nobody else receives it.
        </p>
      </section>

      <section>
        <h2 className="h3">How long we keep it</h2>
        <p>
          Your account, ratings, saves and moods stay until you delete them. A video leaves your Saved list when you
          rate it. We forget a suggestion you didn’t answer after about 90 days, and which emails we sent you after about
          six months. Video details from YouTube are refreshed or deleted within 30 days, as YouTube’s rules require,
          and search results are kept for a day. Limit counters last minutes to a day.
        </p>
      </section>

      <section>
        <h2 className="h3">Your choices</h2>
        <p>
          In <Link className="link" href="/settings">Settings</Link> you can hide your profile, stop appearing in
          search, hide your activity, turn off personalised recommendations, turn emails on or off, download your data, and delete your
          account. Deleting removes your account, ratings, favourites, saves, moods, suggestions, poll nominations, follows and
          activity from our database straight away.
        </p>
      </section>

      <section>
        <h2 className="h3">Children</h2>
        <p>{n} is not for children under 13.</p>
      </section>

      <section>
        <h2 className="h3">Changes and contact</h2>
        <p>If this policy changes, the date at the top changes too, and we’ll tell you in the app if it matters.</p>
        <Contact />
      </section>
    </LegalPage>
  );
}
