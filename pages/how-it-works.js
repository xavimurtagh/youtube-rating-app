import Head from 'next/head';
import Link from 'next/link';
import { BRAND } from '../lib/brand';

// Written by the person who makes this, in their own words. Keep it that way:
// edit for spelling and facts, not for tone.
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
              I’ve spent a mind-blowing amount of my life on YouTube: for entertainment, philosophy, research,
              learning, music and so much more. I’ve had this idea for a few years now, and even built an earlier
              prototype, but I finally feel ready to release a version publicly for people to use.
            </p>
            <p>My main reasons:</p>
            <ul>
              <li>
                <strong>The fun, social side.</strong> I get to see what my friends are loving, their lists and their
                favourites.
              </li>
              <li>
                <strong>Transparency.</strong> I want to know how likely I am to like a video before I watch it, not
                just guess from a thumbnail and a title.
              </li>
              <li>
                <strong>Rewarding smaller channels.</strong> The videos being promoted aren’t always the new and
                inventive ones. I want a way for people to find creators who make great videos but never appear on
                anyone’s home screen, and to reward them for it.
              </li>
            </ul>
            <p>I hope these features add to and improve your experience. If there’s anything you’d like added, please let me know.</p>
          </div>
        </section>

        <section className="section stack">
          <h2 className="h2">How your picks are chosen</h2>
          <div className="prose">
            <p>
              By people. The aim is to find your sort of taste and recommend videos that people with similar taste
              liked. I’ll aim to give you an expected rating too, and in theory, the more ratings there are, the more
              accurate it gets.
            </p>
            <p>
              The problem is that this has only just started, so I can’t recommend videos accurately yet. Until I can,
              you’ll see the best-rated videos from your friends and everyone else.
            </p>
            <p>
              If you don’t agree with a pick or its reason, give it a low rating, which should help the algorithm, or
              let me know. If there’s an issue, telling me helps the recommendations improve for everyone.
            </p>
          </div>
        </section>

        <section className="section stack">
          <h2 className="h2">What I’ll never use</h2>
          <div className="prose">
            <p>
              Views, likes, watch time, or how long you stay. Every score you see is from members’ own ratings, one to
              ten. There’s no autoplay and no endless scroll: you get your picks, and you can keep browsing if you
              want to. Your data is never sold.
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
            <p>
              As for how to rate: as with most rating systems, the higher the better. Rate however you like, but in
              theory, the more of the scale you use, from 1 to 10, the better your recommendations will be.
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
              Plenty here is a first prototype. The name, for one: {BRAND.name} is a working title. (I don’t think it’s
              great, I just couldn’t come up with a good one.) In the new year I’d like members to choose the real one
              in a poll. Whoever suggests the winner gets the credit plus a special profile, and the finalists will get
              some kind of prize too.
            </p>
            <p>
              I want this to feel like it belongs to everyone, so wherever I can, I’ll ask for your input, put things
              to a vote, and build a community everyone enjoys being part of.
            </p>
            <p>
              If you’d like to help with the design, a new look or profile pages, please let me know. I want to use the
              creativity and talent of the people who use this, and I hope to run some competitions for it.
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
              .
            </p>
          </div>
        </section>

        <section className="section stack">
          <h2 className="h2">How to support it</h2>
          <div className="prose">
            <p>
              Just use it. Seeing people use it will make me really happy: I’ve put a lot of time and heart into this,
              and there’s no better reward than that.
            </p>
            <p>
              I hope never to put the main features behind a paywall; I want everyone to be able to use it. What I can’t
              promise is that it stays ad-free. At launch it hasn’t cost me anything, but if it grows I’ll need to start
              paying for quota and storage. We’ll cross that bridge when we come to it, but for now my guess is that
              some ads will come in to cover server costs.
            </p>
            <p>
              You can also support the project through{' '}
              <a className="link" href={BRAND.supportUrl} target="_blank" rel="noopener noreferrer">
                Support the project
              </a>{' '}
              at the bottom of every page. The plan is to give supporters a special badge as a thank-you.
            </p>
          </div>
        </section>
      </div>
    </>
  );
}
