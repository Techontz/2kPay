"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

type Query = Record<string, string | number | undefined>;

/**
 * Fetches `path` whenever it or `query` changes. Data from a previous request is never
 * shown for a new one (it returns null until the new response arrives), and `reload`
 * refreshes in place without blanking the screen.
 */
export function useApi<T>(path: string | null, query?: Query) {
  const key = path ? `${path}?${JSON.stringify(query ?? {})}` : null;
  const [state, setState] = useState<{ key: string | null; data: T | null }>({ key: null, data: null });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!key || !path) return;
    let live = true;
    api<T>(path, { query }).then((data) => {
      if (live) setState({ key, data });
    });
    return () => {
      live = false;
    };
    // `key` already encodes path and query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data: state.key === key ? state.data : null, reload };
}
