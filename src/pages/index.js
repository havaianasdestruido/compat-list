import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useJson from '../components/useJson';

export default function Home() {
  const manifestUrl = useBaseUrl('/bcd/manifest.json');
  const fullDataUrl = useBaseUrl('/bcd/full-data.json');
  const {data: manifest} = useJson(manifestUrl);
  const count = manifest?.featureCount?.toLocaleString();

  return (
    <Layout title="Every browser compatibility entry" description="Explore every entry in MDN browser-compat-data with per-browser support, comparisons, release history, and raw data.">
      <header className="bcd-hero">
        <div className="bcd-hero-inner">
          <div className="bcd-eyebrow">MDN browser-compat-data · open web data</div>
          <h1>Know exactly where your feature works.</h1>
          <p>
            A complete, statically hosted compatibility explorer. Every API, CSS property,
            HTML element, JavaScript feature, WebExtension API, and nested sub-feature gets
            its own page—with all browser support and the original BCD data attached.
          </p>
          <div className="bcd-hero-actions">
            <Link className="bcd-button" to="/search">Search {count ? `${count} ` : ''}features</Link>
            <Link className="bcd-button bcd-button-secondary" to="/compare">Compare features</Link>
            <a className="bcd-button bcd-button-secondary" href={fullDataUrl} download>Download JSON</a>
          </div>
        </div>
      </header>
      <main className="bcd-page">
        <section className="bcd-stats-grid" aria-label="Dataset overview">
          <div className="bcd-stat-card">
            <span className="bcd-stat-number">{count || 'All'}</span>
            <span className="bcd-stat-label">feature pages generated from BCD</span>
          </div>
          <div className="bcd-stat-card">
            <span className="bcd-stat-number">17</span>
            <span className="bcd-stat-label">desktop, mobile, and server browsers</span>
          </div>
          <div className="bcd-stat-card">
            <span className="bcd-stat-number">{manifest?.version || 'BCD'}</span>
            <span className="bcd-stat-label">source dataset version</span>
          </div>
        </section>

        <section className="bcd-section">
          <h2>Find the answer in a few clicks</h2>
          <div className="bcd-card-grid">
            <div className="bcd-card">
              <h3>Is feature X supported?</h3>
              <p>Search by the complete BCD path or a short name, then filter by browser and support status.</p>
              <Link to="/search">Open search →</Link>
            </div>
            <div className="bcd-card">
              <h3>Which browsers agree?</h3>
              <p>Every feature page has an all-browser matrix with versions, removals, flags, partial support, notes, and history.</p>
              <Link to="/features">Browse all entries →</Link>
            </div>
            <div className="bcd-card">
              <h3>Compare two features</h3>
              <p>Put two features side by side, compare every browser, and spot support differences immediately.</p>
              <Link to="/compare">Open comparison →</Link>
            </div>
            <div className="bcd-card">
              <h3>Inspect the source data</h3>
              <p>Each page includes specs, MDN links, tags, status, source file, complete support statements, and raw JSON.</p>
              <a href={fullDataUrl} download>Download the full dataset →</a>
            </div>
          </div>
        </section>

        <section className="bcd-section bcd-page-narrow">
          <h2>Built for static hosting</h2>
          <p>
            This is a Docusaurus site. The build generates real HTML pages and JSON files;
            there is no API server or runtime database required. GitHub Actions publishes the
            resulting <code>build</code> directory to GitHub Pages.
          </p>
          <p className="bcd-muted">
            Source timestamp: {manifest?.sourceTimestamp || 'generated at build time'}.
            Data remains attributable to <a href="https://github.com/mdn/browser-compat-data">MDN browser-compat-data</a>.
          </p>
        </section>
      </main>
    </Layout>
  );
}
