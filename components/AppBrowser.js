import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { androidLink, appBrowser, isAndroid } from '../lib/appBrowser';
import { countStep } from '../lib/stepCount';
import { canTryHere, linkWithTrial, readTrial } from '../lib/trial';
import { BRAND } from '../lib/brand';

/**
 * Google won't sign anyone in from the browser built into TikTok, Instagram and
 * other apps, and those are where our links get tapped. Before sign-in there,
 * this offers the way out: the phone's own browser, with any ratings made so
 * far carried in the link.
 */
const AppBrowserContext = createContext(async () => true);

function Panel({ app, onClose }) {
  const [copied, setCopied] = useState(null);
  const field = useRef(null);
  const link = linkWithTrial();
  const rated = canTryHere() && readTrial().ratings.length > 0;
  const android = isAndroid(navigator.userAgent);

  useEffect(() => {
    if (copied === false) field.current?.select();
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="way-out" role="dialog" aria-modal="false" aria-labelledby="way-out-title">
      <h2 className="h3" id="way-out-title">
        One step first
      </h2>
      <p>
        Google doesn’t allow signing in from inside {app}. Open {BRAND.name} in your own browser to carry on
        {rated ? ', and your ratings come with you' : ''}.
      </p>
      <div className="way-out__actions">
        {android && (
          <a className="btn" href={androidLink(link)}>
            Open my browser
          </a>
        )}
        <button type="button" className={android ? 'btn btn--ghost' : 'btn'} onClick={copy}>
          {copied ? 'Copied. Paste it in your browser' : 'Copy the link'}
        </button>
      </div>
      {copied === false && (
        <input ref={field} className="field" readOnly value={link} aria-label="Copy this link" onFocus={(e) => e.target.select()} />
      )}
      {!rated && <p className="note">Or tap the app’s menu and choose “Open in browser”.</p>}
      <div className="way-out__actions">
        <button type="button" className="textbtn" onClick={() => onClose(true)}>
          Try here anyway
        </button>
        <button type="button" className="textbtn" onClick={() => onClose(false)}>
          Close
        </button>
      </div>
    </div>
  );
}

export function AppBrowserProvider({ children }) {
  const [app, setApp] = useState(null);
  const answer = useRef(null);

  const ask = useCallback(() => {
    const name = appBrowser(navigator.userAgent);
    if (!name) return Promise.resolve(true);
    countStep('inapp');
    answer.current?.(false);
    setApp(name);
    return new Promise((resolve) => {
      answer.current = resolve;
    });
  }, []);

  const close = (carryOn) => {
    setApp(null);
    answer.current?.(carryOn);
    answer.current = null;
  };

  return (
    <AppBrowserContext.Provider value={ask}>
      {children}
      {app && <Panel app={app} onClose={close} />}
    </AppBrowserContext.Provider>
  );
}

/** Resolves true when sign-in can go ahead here, false if they've gone to a browser that allows it. */
export function useRealBrowser() {
  return useContext(AppBrowserContext);
}
