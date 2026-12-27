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

function parseSupport(code: string): { status: 'y' | 'p' | 'n' | 'u'; ver: string } {
  const [head, ver = ''] = code.split(':');
  const status = (head[0] || 'u') as 'y' | 'p' | 'n' | 'u';
  return { status, ver };
}

function SupportBadge({ code }: { code: string }): React.JSX.Element {
  const s = parseSupport(code || 'u');
  if (s.status === 'y') return <span className="badge-compat badge-yes">Yes ({s.ver})</span>;
  if (s.status === 'p') return <span className="badge-compat badge-partial">Partial ({s.ver})</span>;
  if (s.status === 'n') return <span className="badge-compat badge-no">No</span>;
  return <span className="badge-compat badge-unknown">Unknown</span>;
}

export default function ComparePage(): React.JSX.Element {
  const indexUrl = useBaseUrl('/data/index.json');
  const docsBase = useBaseUrl('/docs/entries');
  const [data, setData] = useState<CompactIndex | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [browserA, setBrowserA] = useState('chrome');
  const [browserB, setBrowserB] = useState('firefox');
  const [category, setCategory] = useState('all');
  const [diffMode, setDiffMode] = useState<'all' | 'a_only' | 'b_only' | 'both' | 'neither'>('a_only');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);

  useEffect(() => {
    fetch(indexUrl)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d: CompactIndex) => setData(d))
      .catch((e) => setError(String(e)));
  }, [indexUrl]);

  const { summary, filtered } = useMemo(() => {
    if (!data) return { summary: { both: 0, aOnly: 0, bOnly: 0, neither: 0 }, filtered: [] };
    const aIdx = data.browsers.indexOf(browserA);
    const bIdx = data.browsers.indexOf(browserB);
    const catIdx = category === 'all' ? -1 : data.categories.indexOf(category);
    const q = query.trim().toLowerCase();

    let both = 0;
    let aOnly = 0;
    let bOnly = 0;
    let neither = 0;
    const out: [number, string, string, number, string[]][] = [];

    for (const entry of data.entries) {
      const [cIdx, entryPath, , , support] = entry;
      if (catIdx !== -1 && cIdx !== catIdx) continue;
      if (q && !entryPath.toLowerCase().includes(q)) continue;

      const sA = parseSupport(support[aIdx] || 'u').status === 'y';
      const sB = parseSupport(support[bIdx] || 'u').status === 'y';

      if (sA && sB) both++;
      else if (sA && !sB) aOnly++;
      else if (!sA && sB) bOnly++;
      else neither++;

      if (diffMode === 'a_only' && !(sA && !sB)) continue;
      if (diffMode === 'b_only' && !(!sA && sB)) continue;
      if (diffMode === 'both' && !(sA && sB)) continue;
      if (diffMode === 'neither' && (sA || sB)) continue;

      out.push(entry);
    }

    return { summary: { both, aOnly, bOnly, neither }, filtered: out };
  }, [data, browserA, browserB, category, diffMode, query]);

  const aIdx = data ? data.browsers.indexOf(browserA) : 0;
  const bIdx = data ? data.browsers.indexOf(browserB) : 1;
  const nameA = data ? data.browserNames[aIdx] || browserA : browserA;
  const nameB = data ? data.browserNames[bIdx] || browserB : browserB;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const pageItems = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  return (
    <Layout title="Compare Browsers" description="Side-by-side browser compatibility comparison tool">
      <main className="container margin-vert--lg">
        <h1>Compare Browsers</h1>
        <p>Select any two browsers to compare feature support across the entire MDN browser-compat-data dataset.</p>

        {error && <div className="alert alert--danger">Failed to load index data: {error}</div>}
        {!data && !error && <p>Loading feature index...</p>}

        {data && (
          <>
            <div className="tool-controls">
              <label>
                Browser A:{' '}
                <select
                  value={browserA}
                  onChange={(e) => {
                    setBrowserA(e.target.value);
                    setPage(0);
                  }}
                >
                  {data.browsers.map((b, i) => (
                    <option key={b} value={b}>
                      {data.browserNames[i]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Browser B:{' '}
                <select
                  value={browserB}
                  onChange={(e) => {
                    setBrowserB(e.target.value);
                    setPage(0);
                  }}
                >
                  {data.browsers.map((b, i) => (
                    <option key={b} value={b}>
                      {data.browserNames[i]}
                    </option>
                  ))}
                </select>
              </label>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">All categories</option>
                {data.categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={diffMode}
                onChange={(e) => {
                  setDiffMode(e.target.value as any);
                  setPage(0);
                }}
              >
                <option value="a_only">Only in {nameA}</option>
                <option value="b_only">Only in {nameB}</option>
                <option value="both">Supported in both</option>
                <option value="neither">Not fully supported in either</option>
                <option value="all">All features</option>
              </select>
              <input
                type="text"
                placeholder="Filter by name..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
                style={{ minWidth: 180, flex: '1 1 180px' }}
              />
            </div>

            <div className="hero-grid" style={{ marginTop: '1rem' }}>
              <div className="stat-card" onClick={() => { setDiffMode('both'); setPage(0); }} style={{ cursor: 'pointer' }}>
                <div className="stat-value">{summary.both.toLocaleString()}</div>
                <div className="stat-label">Supported in both</div>
              </div>
              <div className="stat-card" onClick={() => { setDiffMode('a_only'); setPage(0); }} style={{ cursor: 'pointer' }}>
                <div className="stat-value">{summary.aOnly.toLocaleString()}</div>
                <div className="stat-label">Only in {nameA}</div>
              </div>
              <div className="stat-card" onClick={() => { setDiffMode('b_only'); setPage(0); }} style={{ cursor: 'pointer' }}>
                <div className="stat-value">{summary.bOnly.toLocaleString()}</div>
                <div className="stat-label">Only in {nameB}</div>
              </div>
              <div className="stat-card" onClick={() => { setDiffMode('neither'); setPage(0); }} style={{ cursor: 'pointer' }}>
                <div className="stat-value">{summary.neither.toLocaleString()}</div>
                <div className="stat-label">Not full in either</div>
              </div>
            </div>

            <p style={{ opacity: 0.8 }}>
              Showing <strong>{filtered.length.toLocaleString()}</strong> features (page {currentPage + 1} of {totalPages}).
            </p>

            <div className="tool-table-wrap">
              <table className="tool-table">
                <thead>
                  <tr>
                    <th>Feature</th>
                    <th>Category</th>
                    <th>{nameA}</th>
                    <th>{nameB}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map(([cIdx, entryPath, slug, , support]) => {
                    const cat = data.categories[cIdx];
                    return (
                      <tr key={entryPath}>
                        <td>
                          <Link to={`${docsBase}/${cat}/${slug}`}>{entryPath}</Link>
                        </td>
                        <td>
                          <code>{cat}</code>
                        </td>
                        <td>
                          <SupportBadge code={support[aIdx]} />
                        </td>
                        <td>
                          <SupportBadge code={support[bIdx]} />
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
