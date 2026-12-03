import Head from 'next/head';
import Link from 'next/link';
import { BRAND } from '../lib/brand';

// Written in the first person on purpose: this is one person's project, and
// the page should sound like them. Edit freely; keep it honest and plain.
export default function HowItWorks() {
  return (
    <>
      <Head>
        <title>{`How it works — ${BRAND.name}`}</title>
      </Head>
      <div className="page page--narrow">
        <header className="page-head">
          <p className="label">How it works</p>
          <h1 className="h1">
            How this works, and <em>why</em>
          </h1>
          <p className="lede">
            {BRAND.name} is one person’s project. It’s early, it’s changing as people use it, and I’d like you to help
            shape it. Here’s what it does now, what it will never do, and how to tell me what you think.
          </p>
        </header>

        <section className="section stack">
          <h2 className="h2">Why I’m making it</h2>
          <div className="prose">
            <p>
              The best things I’ve watched on YouTube were never the ones the feed pushed hardest. They were the essay
              a friend sent me, the live session I couldn’t stop replaying, the documentary someone wouldn’t stop
              talking about. I wanted a place for those: somewhere to keep the videos that were worth the time, and to
              hear about the next ones from people whose taste I trust.
            </p>
            <p>So this is the opposite of a feed. You rate what you watch, you see what your friends loved, and you get a few picks a day, each with the reason it was chosen.</p>
          </div>
        </section>

        <section className="section stack">
          <h2 className="h2">How your picks are chosen</h2>
          <div className="prose">
            <p>
              Mostly by people. When someone has rated the same videos the way you have, the ones they loved and you
              haven’t seen move up your list. The more videos you agree on, the more their taste counts.
            </p>
            <p>
              Until there’s enough to go on, you’ll see what members here rate best, weighted so that three perfect
              scores can’t beat three hundred strong ones.
            </p>
            <p>Every pick tells you why it’s there. If a reason ever looks wrong, tell me: that’s exactly what I need to hear.</p>
          </div>
        </section>

        <section className="section stack">
          <h2 className="h2">What I’ll never use</h2>
          <div className="prose">
            <p>
              Views, likes, watch time, or how long you stay. Every score you see is from members’ own ratings, one to
              ten. There’s no autoplay and no endless scroll: you get your picks, and you can keep browsing if you
              want to. Nothing here is sold to advertisers.
            </p>
          </div>
        </section>

        <section className="section stack">
          <h2 className="h2">Your ratings, your call</h2>
          <div className="prose">
            <p>
              You can stop your ratings being used for anyone’s picks, hide your activity, or make your profile private
              whenever you like, in{' '}
              <Link className="link" href="/settings">
                Settings
              </Link>
              . Those choices are enforced on the server, not just hidden on the page.
            </p>
          </div>
        </section>

        <section className="section stack">
          <h2 className="h2">Playback</h2>
          <div className="prose">
            <p>
              Videos play in YouTube’s own player, exactly as YouTube serves them, so creators are paid for views and
              ads as usual. {BRAND.disclaimer}
            </p>
          </div>
        </section>

        <section className="section stack">
          <h2 className="h2">
            It’s early, and I’d like your <em>help</em>
          </h2>
          <div className="prose">
            <p>
              Plenty here is a first go. The name, for one: {BRAND.name} is a working title. In the new year I’d like
              members to choose the real one in a poll, and whoever suggests the winner gets the credit.
            </p>
            <p>
              If something is confusing, broken or missing, or you just have an idea,{' '}
              {BRAND.contact ? (
                <>
                  email me at{' '}
                  <a className="link" href={`mailto:${BRAND.contact}`}>
                    {BRAND.contact}
                  </a>
                </>
              ) : (
                'tell me'
              )}
              . I read all of it.
            </p>
          </div>
        </section>
      </div>
    </>
  );
}
