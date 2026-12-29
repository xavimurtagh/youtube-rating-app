import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { writeLook } from '../lib/roomKeep';

/**
 * Room or plain: how the front page and Today look. The server reads the choice
 * from a cookie and sends it with the page (`look`), so there's no flash of the
 * other one. Pages that have only one look don't send it, and no switch shows;
 * a page that's always a room says so with `fixed`.
 */
const LookContext = createContext({ look: null, fixed: false, setLook: () => {} });

export function LookProvider({ initial = null, fixed = false, children }) {
  const [chosen, setChosen] = useState(null);
  const setLook = useCallback((look) => {
    writeLook(look);
    setChosen(look);
  }, []);
  const value = useMemo(() => ({ look: fixed ? initial : initial && (chosen || initial), fixed, setLook }), [initial, fixed, chosen, setLook]);
  return <LookContext.Provider value={value}>{children}</LookContext.Provider>;
}

export const useLook = () => useContext(LookContext);
