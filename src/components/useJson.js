import {useEffect, useState} from 'react';

/** Fetch a generated JSON file, with cancellation for rapid page changes. */
export default function useJson(url) {
  const [state, setState] = useState({data: null, loading: Boolean(url), error: null});

  useEffect(() => {
    if (!url) {
      setState({data: null, loading: false, error: null});
      return undefined;
    }
    let active = true;
    setState({data: null, loading: true, error: null});
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
        return response.json();
      })
      .then((data) => {
        if (active) setState({data, loading: false, error: null});
      })
      .catch((error) => {
        if (active) setState({data: null, loading: false, error});
      });
    return () => {
      active = false;
    };
  }, [url]);

  return state;
}
