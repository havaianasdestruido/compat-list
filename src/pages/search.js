import React, {useEffect, useMemo, useState} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {useLocation} from '@docusaurus/router';
import useJson from '../components/useJson';
import {StatusBadge, SupportBadges} from '../components/BcdStatus';
import {BROWSER_ORDER} from '../components/constants';

const PAGE_SIZE = 100;

export default function SearchPage() {
  const location = useLocation();
  const initialParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const [query, setQuery] = useState(initialParams.get('q') || '');
  const [category, setCategory] = useState(initialParams.get('category') || '');
  const [browser, setBrowser] = useState(initialParams.get('browser') || '');
  const [support, setSupport] = useState(initialParams.get('support') || 'any');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const indexUrl = useBaseUrl('/bcd/search-index.json');
  const browsersUrl = useBaseUrl('/bcd/browsers.json');
  const {data: index, loading, error} = useJson(indexUrl);
  const {data: browsers} = useJson(browsersUrl);
  const features = index || [];

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setQuery(params.get('q') || '');
    setCategory(params.get('category') || '');
    setBrowser(params.get('browser') || '');
    setSupport(params.get('support') || 'any');
  }, [location.search]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, category, browser, support]);

  const categories = useMemo(
    () => [...new Set(features.map((feature) => feature.category))].sort(),
    [features],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return features.filter((feature) => {
      if (category && feature.category !== category) return false;
      if (needle) {
        const haystack = [feature.id, feature.name, feature.sourceFile, ...(feature.tags || [])]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      if (support !== 'any') {
        const cells = browser
          ? [feature.support?.[browser]]
          : Object.values(feature.support || {});
        const statuses = cells.map((cell) => Array.isArray(cell) ? cell[0] : cell?.status);
        if (support === 'supported') {
          if (!statuses.some((status) => ['yes', 'partial', 'flag'].includes(status))) return false;
        } else if (!statuses.includes(support)) {
          return false;
        }
      }
      return true;
    });
  }, [features, query, category, browser, support]);

  const browserIds = browser ? [browser] : ['chrome', 'firefox', 'safari', 'edge'];
  const browserOptions = BROWSER_ORDER.map((id) => ({
    id,
    name: browsers?.[id]?.name || id,
  }));

  return (
    <Layout title="Search all BCD features" description="Search every MDN browser-compat-data entry and filter by browser support.">
      <main className="bcd-page">
        <div className="bcd-eyebrow">Complete dataset search</div>
        <h1>Find a feature</h1>
        <p className="bcd-lead">
          Search the full BCD path, a short name, source file, or tag. Then check exactly which
          browsers support it, including partial and flagged support.
        </p>
        <p className="bcd-actions">
          <Link to="/features">Browse by category</Link> · <Link to="/compare">Compare two features</Link>
        </p>

        <div className="bcd-toolbar" role="search">
          <div className="bcd-field">
            <label htmlFor="bcd-query">Feature, path, source, or tag</label>
            <input
              id="bcd-query"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="e.g. AbortController, css.properties.color, fetch"
            />
          </div>
          <div className="bcd-field">
            <label htmlFor="bcd-category">Category</label>
            <select id="bcd-category" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div className="bcd-field">
            <label htmlFor="bcd-browser">Browser</label>
            <select id="bcd-browser" value={browser} onChange={(event) => setBrowser(event.target.value)}>
              <option value="">All browsers</option>
              {browserOptions.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.id})</option>)}
            </select>
          </div>
          <div className="bcd-field">
            <label htmlFor="bcd-support">Support status</label>
            <select id="bcd-support" value={support} onChange={(event) => setSupport(event.target.value)}>
              <option value="any">Any status</option>
              <option value="supported">Supported (incl. partial/flag)</option>
              <option value="yes">Supported</option>
              <option value="partial">Partial</option>
              <option value="flag">Behind a flag</option>
              <option value="no">Not supported</option>
              <option value="removed">Removed</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>
        </div>

        {error && <div className="bcd-error">Could not load the search index: {error.message}</div>}
        {loading && <p className="bcd-muted">Loading the complete search index…</p>}
        {!loading && !error && (
          <>
            <div className="bcd-results-meta">
              <strong>{filtered.length.toLocaleString()} matching entries</strong>
              {(query || category || browser || support !== 'any') && (
                <button type="button" className="button button--secondary button--sm" onClick={() => {
                  setQuery(''); setCategory(''); setBrowser(''); setSupport('any');
                }}>Clear filters</button>
              )}
            </div>
            <div className="bcd-results-list">
              {filtered.slice(0, visibleCount).map((feature) => (
                <article className="bcd-result" key={feature.slug}>
                  <h3><Link to={`/features/${feature.slug}`}>{feature.id}</Link></h3>
                  <p><code>{feature.category}</code> · {feature.sourceFile || 'BCD source'}</p>
                  {feature.tags?.length > 0 && <p>Tags: {feature.tags.slice(0, 4).join(', ')}{feature.tags.length > 4 ? '…' : ''}</p>}
                  <SupportBadges support={feature.support} browserIds={browserIds} />
                </article>
              ))}
            </div>
            {filtered.length === 0 && <div className="bcd-empty">No entries match these filters. Try a shorter search or clear a filter.</div>}
            {visibleCount < filtered.length && (
              <button type="button" className="button button--primary" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
                Show 100 more ({Math.max(0, filtered.length - visibleCount).toLocaleString()} remaining)
              </button>
            )}
          </>
        )}
        {!loading && !error && <p className="bcd-muted">Showing up to {visibleCount.toLocaleString()} results at a time so the page stays fast.</p>}
      </main>
    </Layout>
  );
}
