import React, { useEffect, useMemo, useState } from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';

type CompactIndex = {
  browsers: string[];
  browserNames: string[];
  categories: string[];
  entries: [number, string, string, number, string[]][];
};

const PAGE_SIZE = 50;

function parseSupport(code: string): { status: 'y' | 'p' | 'n' | 'u'; ver: string; flag: boolean; prefix: boolean } {
  const [head, ver = ''] = code.split(':');
  const status = (head[0] || 'u') as 'y' | 'p' | 'n' | 'u';
  return {
    status,
    ver,
    flag: head.includes('f'),
    prefix: head.includes('x'),
  };
}

export default function ExplorePage(): React.JSX.Element {
  const indexUrl = useBaseUrl('/data/index.json');
  const docsBase = useBaseUrl('/docs/entries');
  const [data, setData] = useState<CompactIndex | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [browserFilter, setBrowserFilter] = useState('chrome');
  const [supportFilter, setSupportFilter] = useState('all');
  const [page, setPage] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cat = params.get('category');
    if (cat) setCategory(cat);
  }, []);

  useEffect(() => {
    fetch(indexUrl)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d: CompactIndex) => setData(d))
      .catch((e) => setError(String(e)));
  }, [indexUrl]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    const catIdx = category === 'all' ? -1 : data.categories.indexOf(category);
    const bIdx = data.browsers.indexOf(browserFilter);

    return data.entries.filter((entry) => {
      const [cIdx, entryPath, , statusBits, support] = entry;
      if (catIdx !== -1 && cIdx !== catIdx) return false;
      if (q && !entryPath.toLowerCase().includes(q)) return false;

      if (statusFilter === 'standard' && !(statusBits & 1)) return false;
      if (statusFilter === 'experimental' && !(statusBits & 2)) return false;
      if (statusFilter === 'deprecated' && !(statusBits & 4)) return false;

      if (supportFilter !== 'all' && bIdx !== -1) {
        const s = parseSupport(support[bIdx] || 'u');
        if (supportFilter === 'yes' && s.status !== 'y') return false;
        if (supportFilter === 'partial' && s.status !== 'p') return false;
        if (supportFilter === 'no' && s.status !== 'n') return false;
        if (supportFilter === 'unknown' && s.status !== 'u') return false;
        if (supportFilter === 'flagged' && !s.flag) return false;
        if (supportFilter === 'prefixed' && !s.prefix) return false;
      }

      return true;
    });
  }, [data, query, category, statusFilter, browserFilter, supportFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const pageItems = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  const bIdx = data ? data.browsers.indexOf(browserFilter) : 0;

  return (
    <Layout title="Feature Explorer" description="Search and filter every entry in MDN browser-compat-data">
      <main className="container margin-vert--lg">
        <h1>Feature Explorer</h1>
        <p>
          Search and filter all entries from <code>@mdn/browser-compat-data</code> by category, status, or browser support.
        </p>

        {error && <div className="alert alert--danger">Failed to load index data: {error}</div>}
        {!data && !error && <p>Loading feature index...</p>}

        {data && (
          <>
            <div className="tool-controls">
              <input
                type="text"
                placeholder="Search feature (e.g. fetch, grid, Array.at)..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
                style={{ minWidth: 260, flex: '1 1 260px' }}
              />
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">All categories ({data.categories.length})</option>
                {data.categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">Any status</option>
                <option value="standard">Standard Track</option>
                <option value="experimental">Experimental</option>
                <option value="deprecated">Deprecated</option>
              </select>
              <select
                value={browserFilter}
                onChange={(e) => {
                  setBrowserFilter(e.target.value);
                  setPage(0);
                }}
              >
                {data.browsers.map((b, i) => (
                  <option key={b} value={b}>
                    {data.browserNames[i]}
                  </option>
                ))}
              </select>
              <select
                value={supportFilter}
                onChange={(e) => {
                  setSupportFilter(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">Any support</option>
                <option value="yes">Supported</option>
                <option value="partial">Partial</option>
                <option value="no">Not supported</option>
                <option value="unknown">Unknown</option>
                <option value="flagged">Requires flag</option>
                <option value="prefixed">Requires prefix</option>
              </select>
            </div>

            <p style={{ opacity: 0.8 }}>
              Showing <strong>{filtered.length.toLocaleString()}</strong> matching entries (page {currentPage + 1} of {totalPages}).
            </p>

            <div className="tool-table-wrap">
              <table className="tool-table">
                <thead>
                  <tr>
                    <th>Feature</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>{data.browserNames[bIdx] || browserFilter}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map(([cIdx, entryPath, slug, statusBits, support]) => {
                    const cat = data.categories[cIdx];
                    const s = parseSupport(support[bIdx] || 'u');
                    return (
                      <tr key={entryPath}>
                        <td>
                          <Link to={`${docsBase}/${cat}/${slug}`}>{entryPath}</Link>
                        </td>
                        <td>
                          <code>{cat}</code>
                        </td>
                        <td style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                          {Boolean(statusBits & 1) && <span className="badge-compat badge-standard">Std</span>}
                          {Boolean(statusBits & 2) && <span className="badge-compat badge-experimental">Exp</span>}
                          {Boolean(statusBits & 4) && <span className="badge-compat badge-deprecated">Dep</span>}
                        </td>
                        <td>
                          {s.status === 'y' && <span className="badge-compat badge-yes">Yes ({s.ver})</span>}
                          {s.status === 'p' && <span className="badge-compat badge-partial">Partial ({s.ver})</span>}
                          {s.status === 'n' && <span className="badge-compat badge-no">No</span>}
                          {s.status === 'u' && <span className="badge-compat badge-unknown">Unknown</span>}
                          {s.flag && <span className="badge-compat badge-flag" style={{ marginLeft: 4 }}>Flag</span>}
                          {s.prefix && <span className="badge-compat badge-prefix" style={{ marginLeft: 4 }}>Prefix</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pagination-bar">
              <button
                className="button button--secondary button--sm"
                disabled={currentPage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Previous
              </button>
              <span>
                Page {currentPage + 1} / {totalPages}
              </span>
              <button
                className="button button--secondary button--sm"
                disabled={currentPage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              >
                Next
              </button>
            </div>
          </>
        )}
      </main>
    </Layout>
  );
}
