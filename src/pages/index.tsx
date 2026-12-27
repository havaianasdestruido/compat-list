import React, { useEffect, useState } from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';

type MetaData = {
  version: string;
  timestamp: string;
  totalEntries: number;
  standardCount: number;
  experimentalCount: number;
  deprecatedCount: number;
  categories: { id: string; count: number }[];
  browsers: { id: string; name: string; type: string; yes: number; partial: number; no: number; unknown: number }[];
};

export default function Home(): React.JSX.Element {
  const metaUrl = useBaseUrl('/data/meta.json');
  const [meta, setMeta] = useState<MetaData | null>(null);

  useEffect(() => {
    fetch(metaUrl)
      .then((r) => r.json())
      .then((d: MetaData) => setMeta(d))
      .catch(() => {});
  }, [metaUrl]);

  return (
    <Layout
      title="Compat List"
      description="Complete browser compatibility reference generated from MDN browser-compat-data"
    >
      <main className="container margin-vert--xl">
        <div style={{ textAlign: 'center', maxWidth: 760, margin: '0 auto 2.5rem' }}>
          <h1 style={{ fontSize: '2.75rem', fontWeight: 800, marginBottom: '0.75rem' }}>
            Compat List
          </h1>
          <p style={{ fontSize: '1.15rem', opacity: 0.85 }}>
            A complete, statically hosted Docusaurus reference for every entry in{' '}
            <a href="https://github.com/mdn/browser-compat-data" target="_blank" rel="noreferrer">
              MDN browser-compat-data
            </a>
            {meta ? ` (v${meta.version})` : ''}. Browse individual browsers, compare support side by side, and inspect every feature page.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap', marginTop: '1.5rem' }}>
            <Link className="button button--primary button--lg" to="/explore">
              Feature Explorer
            </Link>
            <Link className="button button--secondary button--lg" to="/compare">
              Compare Browsers
            </Link>
            <Link className="button button--outline button--primary button--lg" to="/docs/intro">
              Read Docs
            </Link>
          </div>
        </div>

        <div className="hero-grid">
          <Link className="stat-card" to="/docs/categories">
            <div className="stat-value">{meta ? meta.totalEntries.toLocaleString() : '—'}</div>
            <div className="stat-label">Individual feature pages</div>
          </Link>
          <Link className="stat-card" to="/docs/browsers">
            <div className="stat-value">{meta ? meta.browsers.length : '—'}</div>
            <div className="stat-label">Browsers &amp; runtimes tracked</div>
          </Link>
          <Link className="stat-card" to="/docs/categories">
            <div className="stat-value">{meta ? meta.categories.length : '—'}</div>
            <div className="stat-label">Top-level BCD categories</div>
          </Link>
          <Link className="stat-card" to="/docs/comparisons/overview">
            <div className="stat-value">{meta ? meta.standardCount.toLocaleString() : '—'}</div>
            <div className="stat-label">Standard track features</div>
          </Link>
        </div>

        {meta && (
          <>
            <h2 className="margin-top--xl">Browse by Category</h2>
            <div className="hero-grid" style={{ marginTop: '1rem' }}>
              {meta.categories.map((c) => (
                <Link key={c.id} className="stat-card" to={`/docs/categories/${c.id}`}>
                  <div className="stat-value" style={{ fontSize: '1.45rem' }}>
                    {c.id}
                  </div>
                  <div className="stat-label">{c.count.toLocaleString()} entries</div>
                </Link>
              ))}
            </div>

            <h2 className="margin-top--xl">Browsers Overview</h2>
            <div className="tool-table-wrap margin-top--md">
              <table className="tool-table">
                <thead>
                  <tr>
                    <th>Browser</th>
                    <th>Type</th>
                    <th>Supported</th>
                    <th>Partial</th>
                    <th>Not Supported</th>
                    <th>Unknown</th>
                  </tr>
                </thead>
                <tbody>
                  {meta.browsers.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <Link to={`/docs/browsers/${b.id}`}>
                          <strong>{b.name}</strong>
                        </Link>
                      </td>
                      <td>{b.type}</td>
                      <td>
                        <span className="badge-compat badge-yes">
                          {b.yes.toLocaleString()} ({((b.yes / meta.totalEntries) * 100).toFixed(1)}%)
                        </span>
                      </td>
                      <td>{b.partial.toLocaleString()}</td>
                      <td>{b.no.toLocaleString()}</td>
                      <td>{b.unknown.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </Layout>
  );
}
