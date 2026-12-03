import { useCallback, useEffect, useRef, useState } from "react";

/** Charge des données ; recharge quand `key` change ou via reload(). */
export function useAsync(fetcher, key, enabled = true) {
  const [state, setState] = useState({ loading: enabled });
  const [tick, setTick] = useState(0);
  const ref = useRef(fetcher);
  ref.current = fetcher;
  useEffect(() => {
    if (!enabled) { setState({ loading: false }); return; }
    let alive = true;
    setState((s) => ({ data: s.data, loading: true }));
    ref.current().then((data) => alive && setState({ data, loading: false }), (e) => alive && setState((s) => ({ data: s.data, loading: false, error: e, status: e.status })));
    return () => { alive = false; };
  }, [key, enabled, tick]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { ...state, reload };
}
