import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import { ArrowIcon, SearchIcon } from './Icons';

export default function SearchBox({ variant = 'header', placeholder = 'Search features, APIs, CSS…' }) {
  const dataUrl = useBaseUrl('/data/search-index.json');
  const baseUrl = useBaseUrl('/');
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const inputRef = useRef(null);
  const loadedRef = useRef(false);

  const loadIndex = useCallback(async () => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    setLoading(true);
    try {
      const response = await fetch(dataUrl);
      if (!response.ok) throw new Error('Search index unavailable');
      setIndex(await response.json());
      setError(false);
    } catch (err) {
      loadedRef.current = false;
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [dataUrl]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const tag = event.target && event.target.tagName;
      if (event.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        event.preventDefault();
        inputRef.current && inputRef.current.focus();
        setOpen(true);
        loadIndex();
      }
      if (event.key === 'Escape') {
        setOpen(false);
        inputRef.current && inputRef.current.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loadIndex]);

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];
    const scored = [];
    for (const item of index) {
      const title = item.title.toLowerCase();
      const id = item.id.toLowerCase();
      let score = -1;
      if (title === term) score = 0;
      else if (title.startsWith(term)) score = 1;
      else if (id.includes(term)) score = 2;
      else if (title.includes(term)) score = 3;
      else if ((item.description || '').toLowerCase().includes(term)) score = 4;
      if (score >= 0) scored.push({ item, score });
    }
    return scored
      .sort((a, b) => a.score - b.score || a.item.id.length - b.item.id.length)
      .slice(0, variant === 'hero' ? 6 : 8)
      .map((result) => result.item);
  }, [index, query, variant]);

  const showResults = open && query.trim().length > 0;
  const hrefFor = (url) => `${baseUrl}${url.replace(/^\//, '')}`;

  return (
    <div className={`cl-search cl-search-${variant}`}>
      <div className="cl-search-input-wrap">
        <SearchIcon size={variant === 'hero' ? 21 : 17} />
        <input
          ref={inputRef}
          type="search"
          value={query}
          placeholder={placeholder}
          aria-label={placeholder}
          onFocus={() => { setOpen(true); loadIndex(); }}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); loadIndex(); }}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        />
        {variant === 'header' ? <kbd>/</kbd> : <span className="cl-search-hint">Search the atlas</span>}
      </div>
      {showResults && (
        <div className="cl-search-results" role="listbox">
          {loading && <div className="cl-search-message">Loading the feature index…</div>}
          {!loading && error && <div className="cl-search-message">Search is unavailable. Try the explorer page.</div>}
          {!loading && !error && results.length === 0 && <div className="cl-search-message">No entries match “{query}”.</div>}
          {!loading && results.map((item) => (
            <Link
              key={item.id}
              to={hrefFor(item.url)}
              className="cl-search-result"
              onMouseDown={(event) => event.preventDefault()}
            >
              <span className="cl-search-result-icon">{item.section.slice(0, 1).toUpperCase()}</span>
              <span className="cl-search-result-copy">
                <strong>{item.title}</strong>
                <small>{item.id}</small>
              </span>
              <span className="cl-search-result-section">{item.sectionLabel}</span>
              <ArrowIcon size={14} />
            </Link>
          ))}
          {!loading && results.length > 0 && (
            <Link className="cl-search-all" to={hrefFor(`/explore?q=${encodeURIComponent(query)}`)} onMouseDown={(event) => event.preventDefault()}>
              See all results in Explorer <ArrowIcon size={14} />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
