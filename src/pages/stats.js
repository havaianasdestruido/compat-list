import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useJson from '../components/useJson';
import {BROWSER_ORDER, STATUS_LABELS} from '../components/constants';

export default function StatsPage() {
  const statsUrl = useBaseUrl('/bcd/stats.json');
  const browsersUrl = useBaseUrl('/bcd/browsers.json');
  const manifestUrl = useBaseUrl('/bcd/manifest.json');
  const fullDataUrl = useBaseUrl('/bcd/full-data.json');
  const searchIndexUrl = useBaseUrl('/bcd/search-index.json');
  const {data: stats, loading, error} = useJson(statsUrl);
  const {data: browsers} = useJson(browsersUrl);
  const {data: manifest} = useJson(manifestUrl);

  const categories = stats ? Object.entries(stats.categories).sort((a, b) => b[1].count - a[1].count) : [];

  return (
    <Layout title="BCD dataset statistics" description="Coverage and category statistics for the complete MDN browser-compat-data dataset.">
      <main className="bcd-page">
        <div className="bcd-eyebrow">Dataset at a glance</div>
        <h1>Compatibility statistics</h1>
        <p className="bcd-lead">
          Coverage is calculated from the normalized support statements on every generated feature
          page. Partial and flagged support count as usable, but remain separately visible.
        </p>
        <p className="bcd-actions">
          <Link to="/features">Browse features</Link> · <Link to="/compare">Compare browsers</Link>
          <a href={fullDataUrl} download>Full JSON</a> · <a href={searchIndexUrl} download>Search index JSON</a>
        </p>
        {error && <div className="bcd-error">Could not load statistics: {error.message}</div>}
        {loading && <p className="bcd-muted">Calculating statistics…</p>}
        {stats && (
          <>
            <div className="bcd-stats-grid">
              <div className="bcd-stat-card"><span className="bcd-stat-number">{stats.featureCount.toLocaleString()}</span><span className="bcd-stat-label">feature entries</span></div>
              <div className="bcd-stat-card"><span className="bcd-stat-number">{stats.browserCount}</span><span className="bcd-stat-label">browsers and runtimes</span></div>
              <div className="bcd-stat-card"><span className="bcd-stat-number">{stats.version}</span><span className="bcd-stat-label">BCD version</span></div>
            </div>
            <p className="bcd-muted">Source timestamp: {stats.timestamp || 'not supplied'} · Generated: {manifest?.generatedAt || 'at build time'}</p>

            <section className="bcd-section">
              <h2>Entries by category</h2>
              <table className="bcd-stats-table">
                <thead><tr><th>Category</th><th>Entries</th><th>Share</th><th>Browse</th></tr></thead>
                <tbody>
                  {categories.map(([category, value]) => (
                    <tr key={category}>
                      <th scope="row"><code>{category}</code></th>
                      <td>{value.count.toLocaleString()}</td>
                      <td>{((value.count / stats.featureCount) * 100).toFixed(1)}%</td>
                      <td><Link to={`/search?category=${encodeURIComponent(category)}`}>Search category →</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="bcd-section">
              <h2>Coverage by browser</h2>
              <table className="bcd-stats-table">
                <thead><tr><th>Browser</th><th>Type</th><th>Supported</th><th>Partial</th><th>Flagged</th><th>Unsupported / removed</th><th>Unknown</th><th>Coverage</th></tr></thead>
                <tbody>
                  {BROWSER_ORDER.map((id) => {
                    const value = stats.browsers[id];
                    if (!value) return null;
                    const coverage = value.total ? ((value.supported / value.total) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={id}>
                        <th scope="row"><Link to={`/browsers/${id}`}>{browsers?.[id]?.name || value.name || id}</Link><br /><code>{id}</code></th>
                        <td>{value.type}</td>
                        <td>{(value.counts.yes || 0).toLocaleString()}</td>
                        <td>{(value.counts.partial || 0).toLocaleString()}</td>
                        <td>{(value.counts.flag || 0).toLocaleString()}</td>
                        <td>{((value.counts.no || 0) + (value.counts.removed || 0)).toLocaleString()}</td>
                        <td>{((value.counts.unknown || 0) + (value.counts.mirror || 0)).toLocaleString()}</td>
                        <td>{coverage}%<span className="bcd-coverage"><span style={{width: `${coverage}%`}} /></span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>

            <section className="bcd-section bcd-page-narrow">
              <h2>How to read the statuses</h2>
              <p><strong>{STATUS_LABELS.yes}:</strong> supported in the listed version or later.</p>
              <p><strong>{STATUS_LABELS.partial}:</strong> available, but with documented limitations.</p>
              <p><strong>{STATUS_LABELS.flag}:</strong> available only after enabling a browser flag.</p>
              <p><strong>{STATUS_LABELS.no} / {STATUS_LABELS.removed}:</strong> not available in the current release.</p>
              <p className="bcd-muted">Every status is backed by the original BCD statement, including notes and historical versions, on each feature page.</p>
            </section>
          </>
        )}
      </main>
    </Layout>
  );
}
