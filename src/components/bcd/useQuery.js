import {useEffect, useState} from 'react';

/**
 * Reads the query string after hydration.
 *
 * Starting from an empty `URLSearchParams` on both the server and the first
 * client render keeps hydration deterministic; the real values arrive in an
 * effect, which is also what deep links (`?features=…`) rely on.
 */
export function useQueryParams() {
  const [params, setParams] = useState(() => new URLSearchParams());
  useEffect(() => {
    const update = () => setParams(new URLSearchParams(window.location.search));
    update();
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);
  return params;
}
