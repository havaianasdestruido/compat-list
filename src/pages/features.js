import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useJson from '../components/useJson';

export default function FeaturesPage() {
  const statsUrl = useBaseUrl('/bcd/stats.json');
  const manifestUrl = useBaseUrl('/bcd/manifest.json');
  const {data: stats, loading, error} = useJson(statsUrl);
  const {data: manifest} = useJson(manifestUrl);
  const categories = stats
    ? Object.entries(stats.categories).sort((a, b) => a[0].localeCompare(b[0]))
    : [];

  return (
    <Layout title="All BCD features" description="Browse every entry in MDN browser-compat-data by category.">
      <main className="bcd-page">
        <div className="bcd-eyebrow">Complete compatibility collection</div>
        <h1>Every BCD entry</h1>
        <p className="bcd-lead">
          Each compatibility entry has its own statically generated HTML page with an
          all-browser support matrix and the complete raw BCD object. Choose a category or
          use search to find a specific API, property, method, event, or sub-feature.
        </p>
        <p className="bcd-actions">
          <Link className="bcd-button" to="/search">Search all features</Link>
          <Link className="bcd-button bcd-button-secondary" to="/compare">Compare features</Link>
        </p>
        {error && <div className="bcd-error">Could not load categories: {error.message}</div>}
        {loading && <p className="bcd-muted">Loading the category index…</p>}
        {stats && (
          <>
            <div className="bcd-stats-grid">
              <div className="bcd-stat-card"><span className="bcd-stat-number">{stats.featureCount.toLocaleString()}</span><span className="bcd-stat-label">static feature pages</span></div>
              <div className="bcd-stat-card"><span className="bcd-stat-number">{categories.length}</span><span className="bcd-stat-label">top-level categories</span></div>
              <div className="bcd-stat-card"><span className="bcd-stat-number">{manifest?.version || stats.version}</span><span className="bcd-stat-label">BCD source version</span></div>
            </div>
            <section className="bcd-section">
              <h2>Categories</h2>
              <table className="bcd-category-table">
                <thead><tr><th>Category</th><th>Entries</th><th>Share</th><th>Browse</th></tr></thead>
                <tbody>
                  {categories.map(([category, value]) => (
                    <tr key={category}>
                      <th scope="row"><code>{category}</code></th>
                      <td>{value.count.toLocaleString()}</td>
                      <td>{((value.count / stats.featureCount) * 100).toFixed(1)}%</td>
                      <td><Link to={`/search?category=${encodeURIComponent(category)}`}>Search {category} →</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}
        <section className="bcd-section bcd-page-narrow">
          <h2>What is included?</h2>
          <p>
            BCD nests features deeply. For example, an API interface, its constructor, a method,
            an event, and an event property are separate entries. This site does not collapse
            those into one page: every BCD path gets a stable URL and its own support data.
          </p>
          <p className="bcd-muted">
            Feature pages are plain static HTML for fast hosting and search indexing. Search,
            comparison, and statistics use the generated JSON files alongside them.
          </p>
        </section>
      </main>
    </Layout>
  );
}
