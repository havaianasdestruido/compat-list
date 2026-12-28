/**
 * Explorer: client-side filtering over every generated entry page.
 *
 * The dataset is fetched once from `static/data/index.json` (one compact row per BCD
 * entry) so the 21k+ rows never enter the webpack bundle; filters are mirrored into the
 * query string, which makes any view linkable (and is what the generated pages deep-link).
 */

import React, {useEffect, useMemo, useRef, useState} from 'react';
import Layout from '@theme/Layout';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import styles from './explorer.module.css';

type Row = {
  k: string;
  ns: string;
  g: string;
  n: string;
  u: string;
  s: string;
  d: number;
  x: string;
  b: string;
  f: string;
  t: string;
  c: string;
  sp: number;
};

type Browser = {id: string; name: string; slug: string; type: string; current: string | null};

const GLYPH: Record<string, string> = {
  y: '✅',
  p: '🟠',
  f: '⚑',
  v: '🧪',
  r: '🚫',
  n: '❌',
  u: '❓',
  '-': '∅',
};

const STATE_OPTIONS = [
  {value: '', label: 'any state'},
  {value: 'y', label: '✅ fully supported'},
  {value: 'p', label: '🟠 partial'},
  {value: 'f', label: '⚑ behind a flag'},
  {value: 'v', label: '🧪 preview only'},
  {value: 'r', label: '🚫 removed'},
  {value: 'n', label: '❌ not supported'},
  {value: 'u', label: '❓ unknown'},
  {value: '-', label: '∅ no statement'},
];

const PAGE = 250;

export default function Explorer() {
  const {siteConfig} = useDocusaurusContext();
  const base = siteConfig.baseUrl;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [browsers, setBrowsers] = useState<Browser[]>([]);
  const [order, setOrder] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('Loading 21,477 entries…');

  // SSR-safe: the query string is only available in the browser, so filters are applied
  // in an effect after mount instead of during the first render.
  const [initial] = useState(() =>
    typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search),
  );
  const [query, setQuery] = useState(initial.get('q') ?? '');
  const [namespace, setNamespace] = useState(initial.get('ns') ?? '');
  const [group, setGroup] = useState(initial.get('group') ?? '');
  const [browser, setBrowser] = useState(initial.get('browser') ?? '');
  const [state, setState] = useState(initial.get('state') ?? '');
  const [notBrowser, setNotBrowser] = useState(initial.get('not') ?? '');
  const [baseline, setBaseline] = useState(initial.get('baseline') ?? '');
  const [collection, setCollection] = useState(initial.get('collection') ?? '');
  const [featureStatus, setFeatureStatus] = useState(initial.get('status') ?? '');
  const [sort, setSort] = useState(initial.get('sort') ?? 'key');
  const [limit, setLimit] = useState(PAGE);
  const [showAllBrowsers, setShowAllBrowsers] = useState(initial.get('all') === '1');
  const debounce = useRef<number | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [index, meta] = await Promise.all([
          fetch(`${base}data/index.json`).then((response) => response.json()),
          fetch(`${base}data/browsers.json`).then((response) => response.json()),
        ]);
        if (cancelled) return;
        setRows(index.rows);
        setBrowsers(meta.browsers);
        setOrder(meta.order);
        setStatus(`${index.rows.length.toLocaleString('en-US')} entries loaded · BCD ${index.bcdVersion}`);
      } catch (problem: any) {
        if (!cancelled) setError(String(problem?.message ?? problem));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [base]);

  // keep the URL in sync so any filter combination is shareable
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.clearTimeout(debounce.current);
    debounce.current = window.setTimeout(() => {
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (namespace) params.set('ns', namespace);
      if (group) params.set('group', group);
      if (browser) params.set('browser', browser);
      if (state) params.set('state', state);
      if (notBrowser) params.set('not', notBrowser);
      if (baseline) params.set('baseline', baseline);
      if (collection) params.set('collection', collection);
      if (featureStatus) params.set('status', featureStatus);
      if (sort !== 'key') params.set('sort', sort);
      if (showAllBrowsers) params.set('all', '1');
      const search = params.toString();
      window.history.replaceState(null, '', search ? `?${search}` : window.location.pathname);
    }, 250);
    return () => window.clearTimeout(debounce.current);
  }, [query, namespace, group, browser, state, notBrowser, baseline, collection, featureStatus, sort, showAllBrowsers]);

  const namespaces = useMemo(() => {
    if (!rows) return [];
    return [...new Set(rows.map((row) => row.ns))].sort();
  }, [rows]);

  const groups = useMemo(() => {
    if (!rows) return [];
    return [...new Set(rows.filter((row) => !namespace || row.ns === namespace).map((row) => row.g))].sort();
  }, [rows, namespace]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const needle = query.trim().toLowerCase();
    const collectionNeedle = collection.trim().toLowerCase();
    const browserIndex = browser ? order.indexOf(browser) : -1;
    const notIndex = notBrowser ? order.indexOf(notBrowser) : -1;

    const result = rows.filter((row) => {
      if (namespace && row.ns !== namespace) return false;
      if (group && row.g !== group) return false;
      if (needle && !row.k.toLowerCase().includes(needle) && !row.n.toLowerCase().includes(needle)) return false;
      if (browserIndex >= 0 && state) {
        if (row.s[browserIndex] !== state) return false;
      } else if (browserIndex >= 0) {
        const code = row.s[browserIndex];
        if (!'ypfv'.includes(code)) return false;
      }
      if (notIndex >= 0) {
        const code = row.s[notIndex];
        if ('ypfv'.includes(code)) return false;
      }
      if (baseline === 'yes' && !row.b) return false;
      if (baseline === 'no' && row.b) return false;
      if (baseline.startsWith('2') && !row.b.startsWith(baseline)) return false;
      if (collectionNeedle && !row.t.toLowerCase().includes(collectionNeedle)) return false;
      if (featureStatus === 'experimental' && row.x[0] !== '1') return false;
      if (featureStatus === 'deprecated' && row.x[1] !== '1') return false;
      if (featureStatus === 'non-standard' && row.x[2] !== '1') return false;
      if (featureStatus === 'no-status' && row.x[3] !== '1') return false;
      return true;
    });

    result.sort((a, b) => {
      if (sort === 'baseline') return (b.b || '').localeCompare(a.b || '');
      if (sort === 'baseline-oldest') return (a.b || '').localeCompare(b.b || '');
      if (sort === 'first') return (a.f || '').localeCompare(b.f || '');
      if (sort === 'subfeatures') return b.sp - a.sp;
      return a.k.localeCompare(b.k);
    });
    return result;
  }, [rows, query, namespace, group, browser, state, notBrowser, baseline, collection, featureStatus, sort, order]);

  const columns = showAllBrowsers ? order : ['chrome', 'edge', 'firefox', 'safari'];
  const nameOf = (id: string) => browsers.find((item) => item.id === id)?.name ?? id;

  return (
    <Layout title="Explorer" description="Filter every browser-compat-data entry by browser, support state, year or collection.">
      <div className={styles.explorer}>
        <h1>Entry explorer</h1>
        <p className={styles.sub}>
          Every page on this site, filterable. Results and filters stay in the URL, so any view can
          be shared or bookmarked. The same data is available as{' '}
          <a href={`${base}data/index.json`}>JSON</a> and <a href={`${base}data/features.csv`}>CSV</a>.
        </p>

        <div className={styles.filters}>
          <label>
            Search
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="entry name or path"
            />
          </label>
          <label>
            Namespace
            <select
              value={namespace}
              onChange={(event) => {
                setNamespace(event.target.value);
                setGroup('');
              }}>
              <option value="">all</option>
              {namespaces.map((ns) => (
                <option key={ns} value={ns}>
                  {ns}
                </option>
              ))}
            </select>
          </label>
          <label>
            Group
            <select value={group} onChange={(event) => setGroup(event.target.value)}>
              <option value="">all</option>
              {groups.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label>
            Browser supports
            <select value={browser} onChange={(event) => setBrowser(event.target.value)}>
              <option value="">any</option>
              {browsers.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            …in state
            <select value={state} onChange={(event) => setState(event.target.value)}>
              {STATE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Browser missing it
            <select value={notBrowser} onChange={(event) => setNotBrowser(event.target.value)}>
              <option value="">none</option>
              {browsers.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Baseline
            <select value={baseline} onChange={(event) => setBaseline(event.target.value)}>
              <option value="">any</option>
              <option value="yes">available in all core families</option>
              <option value="no">not yet available</option>
              {[2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026].map((year) => (
                <option key={year} value={String(year)}>
                  became available in {year}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select value={featureStatus} onChange={(event) => setFeatureStatus(event.target.value)}>
              <option value="">any</option>
              <option value="experimental">experimental</option>
              <option value="deprecated">deprecated</option>
              <option value="non-standard">non-standard</option>
              <option value="no-status">no status stored</option>
            </select>
          </label>
          <label>
            Collection
            <input
              value={collection}
              onChange={(event) => setCollection(event.target.value)}
              placeholder="web-features name"
            />
          </label>
          <label>
            Sort
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="key">entry name</option>
              <option value="baseline">baseline (newest)</option>
              <option value="baseline-oldest">baseline (oldest)</option>
              <option value="first">first supported (oldest)</option>
              <option value="subfeatures">most sub-features</option>
            </select>
          </label>
          <label className={styles.checkbox}>
            All browsers
            <input
              type="checkbox"
              checked={showAllBrowsers}
              onChange={(event) => setShowAllBrowsers(event.target.checked)}
            />
          </label>
          <button
            className="button button--sm"
            type="button"
            onClick={() => {
              setQuery('');
              setNamespace('');
              setGroup('');
              setBrowser('');
              setState('');
              setNotBrowser('');
              setBaseline('');
              setCollection('');
              setFeatureStatus('');
              setSort('key');
            }}>
            Reset
          </button>
        </div>

        <div className={styles.status}>
          {error ? (
            <span className={styles.error}>Could not load the index: {error}</span>
          ) : (
            <>
              <strong>{filtered.length.toLocaleString('en-US')}</strong> matching entries ·{' '}
              {status}
            </>
          )}
        </div>

        {rows && (
          <div className={styles.results}>
            <table>
              <thead>
                <tr>
                  <th>Entry</th>
                  <th>Depth</th>
                  {columns.map((id) => (
                    <th key={id} title={nameOf(id)}>
                      {nameOf(id)}
                    </th>
                  ))}
                  <th>Baseline</th>
                  <th>First supported</th>
                  <th>Sub</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, limit).map((row) => {
                  const first = row.f ? row.f.split(':') : [];
                  return (
                    <tr key={row.k}>
                      <td className={styles.key}>
                        <a href={`${base}${row.u.slice(1)}`}>{row.k}</a>
                        {row.t ? <span className={styles.tags}> {row.t}</span> : null}
                      </td>
                      <td>{row.d}</td>
                      {columns.map((id) => {
                        const index = order.indexOf(id);
                        const code = row.s[index] ?? '-';
                        return (
                          <td key={id} className={styles.glyph} title={code}>
                            {GLYPH[code] ?? '·'}
                          </td>
                        );
                      })}
                      <td>{row.b || <span className={styles.muted}>—</span>}</td>
                      <td>
                        {first.length === 2 ? (
                          <>
                            {nameOf(first[0])}{' '}
                            <span className={styles.muted}>{first[1]}</span>
                          </>
                        ) : (
                          <span className={styles.muted}>—</span>
                        )}
                      </td>
                      <td>{row.sp || ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length > limit && (
              <button className="button button--primary" type="button" onClick={() => setLimit(limit + PAGE * 2)}>
                Show {Math.min(PAGE * 2, filtered.length - limit)} more of{' '}
                {(filtered.length - limit).toLocaleString('en-US')} remaining
              </button>
            )}
          </div>
        )}

        {!rows && !error && <div className={styles.loading}>Loading the entry index…</div>}
      </div>
    </Layout>
  );
}
