// One in-flight lookup per screen. Chord lookups take 20 seconds to two
// minutes, long enough for the player to give up and open something else. The
// returned function starts a lookup and hands back its AbortSignal: it aborts
// when the screen unmounts or a newer lookup starts, so the caller can pass it
// to fetch and check `signal.aborted` before acting on a late answer.

import { useCallback, useEffect, useRef } from "react";

export function useLookupSignal(): () => AbortSignal {
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  return useCallback(() => {
    current.current?.abort();
    current.current = new AbortController();
    return current.current.signal;
  }, []);
}
