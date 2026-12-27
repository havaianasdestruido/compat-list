import React, {useEffect, useMemo, useState} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {useLocation} from '@docusaurus/router';
import useJson from '../components/useJson';
import {StatusBadge} from '../components/BcdStatus';
import {BROWSER_ORDER, normalizeClientCell} from '../components/constants';

function FeatureSelect({id, label, value, features, onChange}) {
  return (
    <div className="bcd-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Choose a feature…</option>
        {features.map((feature) => (
          <option key={feature.slug} value={feature.slug}>{feature.id}</option>
        ))}
      </select>
    </div>
  );
}

function FeatureHeading({feature, label}) {
  if (!feature) return <div className="bcd-compare-feature"><h2>{label}</h2><p className="bcd-muted">Select a feature to load its complete support data.</p></div>;
  return (
    <div className="bcd-compare-feature">
      <div className="bcd-eyebrow">{label}</div>
      <h2><Link to={`/features/${feature.slug}`}>{feature.id}</Link></h2>
      <p className="bcd-muted"><code>{feature.category}</code> · {feature.sourceFile}</p>
    </div>
  );
}

function CompareCell({cell}) {
  const normalized = normalizeClientCell(cell);
  if (!normalized) return <span className="bcd-muted">—</span>;
  return (
    <>
      <StatusBadge cell={normalized} />
      <span className="bcd-cell-version">Added: {String(normalized.versionAdded ?? '—')}</span>
      {normalized.versionRemoved != null && <span className="bcd-cell-version">Removed: {String(normalized.versionRemoved)}</span>}
    </>
  );
}

export default function ComparePage() {
  const location = useLocation();
  const initialParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const [featureA, setFeatureA] = useState(initialParams.get('feature') || '');
  const [featureB, setFeatureB] = useState(initialParams.get('feature2') || '');
  const [highlightedBrowser, setHighlightedBrowser] = useState(initialParams.get('browser') || '');

  const indexUrl = useBaseUrl('/bcd/comparison-index.json');
  const browsersUrl = useBaseUrl('/bcd/browsers.json');
  const statsUrl = useBaseUrl('/bcd/stats.json');
  const {data: index, loading: indexLoading, error: indexError} = useJson(indexUrl);
  const {data: browsers} = useJson(browsersUrl);
  const {data: stats} = useJson(statsUrl);
  const features = index || [];

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setFeatureA(params.get('feature') || '');
    setFeatureB(params.get('feature2') || '');
    setHighlightedBrowser(params.get('browser') || '');
  }, [location.search]);

  const selectedA = features.find((feature) => feature.slug === featureA) || null;
  const selectedB = features.find((feature) => feature.slug === featureB) || null;
  const browserIds = BROWSER_ORDER.filter((id) => browsers?.[id] || !browsers);

  return (
    <Layout title="Compare BCD features and browsers" description="Compare two MDN browser-compat-data features across every tracked browser.">
      <main className="bcd-page">
        <div className="bcd-eyebrow">Side-by-side compatibility</div>
        <h1>Compare features</h1>
        <p className="bcd-lead">
          Choose any two BCD entries. The matrix below checks all 17 browsers, including mobile
          and server runtimes, and shows the added and removed versions for each one.
        </p>
        <p className="bcd-actions"><Link to="/search">Search for a feature</Link> · <Link to="/browsers">Browser release guide</Link></p>

        {indexError && <div className="bcd-error">Could not load features: {indexError.message}</div>}
        {indexLoading && <p className="bcd-muted">Loading the feature list…</p>}
        <div className="bcd-toolbar" style={{gridTemplateColumns: '1fr 1fr auto'}}>
          <FeatureSelect id="compare-a" label="Feature A" value={featureA} features={features} onChange={setFeatureA} />
          <FeatureSelect id="compare-b" label="Feature B" value={featureB} features={features} onChange={setFeatureB} />
          <div className="bcd-field">
            <label aria-hidden="true">&nbsp;</label>
            <button type="button" className="button button--secondary" onClick={() => { setFeatureA(featureB); setFeatureB(featureA); }}>Swap A / B</button>
          </div>
        </div>

        <div className="bcd-compare-grid">
          <FeatureHeading feature={selectedA} label="Feature A" />
          <FeatureHeading feature={selectedB} label="Feature B" />
        </div>

        {(selectedA || selectedB) && (
          <>
            <h2>All-browser comparison</h2>
            <table className="bcd-compare-table">
              <thead><tr><th>Browser</th><th>Feature A</th><th>Feature B</th><th>Relationship</th></tr></thead>
              <tbody>
                {browserIds.map((id) => {
                  const cellA = normalizeClientCell(selectedA?.support?.[id]);
                  const cellB = normalizeClientCell(selectedB?.support?.[id]);
                  const same = cellA && cellB && cellA.status === cellB.status && cellA.versionAdded === cellB.versionAdded;
                  return (
                    <tr key={id} className={highlightedBrowser === id ? 'bcd-highlight' : ''}>
                      <th scope="row">{browsers?.[id]?.name || id}<br /><code>{id}</code></th>
                      <td><CompareCell cell={cellA} /></td>
                      <td><CompareCell cell={cellB} /></td>
                      <td>{cellA && cellB ? (same ? 'Same status and version' : 'Different') : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="bcd-muted">Open a feature above for notes, flags, prefixes, specifications, tags, and the complete raw BCD object.</p>
          </>
        )}

        <section className="bcd-section">
          <h2>Browser overview</h2>
          <p className="bcd-muted">Coverage across the generated feature set. Select a browser for its complete release history.</p>
          <table className="bcd-stats-table">
            <thead><tr><th>Browser</th><th>Type</th><th>Supported entries</th><th>Coverage</th><th>Release history</th></tr></thead>
            <tbody>
              {browserIds.map((id) => {
                const browserStats = stats?.browsers?.[id];
                const total = browserStats?.total || 0;
                const supported = browserStats?.supported || 0;
                const coverage = total ? ((supported / total) * 100).toFixed(1) : '—';
                return (
                  <tr key={id} className={highlightedBrowser === id ? 'bcd-highlight' : ''}>
                    <th scope="row">{browsers?.[id]?.name || id}</th>
                    <td>{browsers?.[id]?.type || browserStats?.type || '—'}</td>
                    <td>{total ? `${supported.toLocaleString()} / ${total.toLocaleString()}` : '—'}</td>
                    <td>{coverage}{coverage !== '—' && <span className="bcd-coverage"><span style={{width: `${coverage}%`}} /></span>}</td>
                    <td><Link to={`/browsers/${id}`}>Releases →</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </main>
    </Layout>
  );
}
