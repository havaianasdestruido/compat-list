import React, { useEffect, useMemo, useState } from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import { useLocation } from '@docusaurus/router';
import manifest from '../generated/manifest.json';
import SupportPill from '../components/SupportPill';
import { ArrowIcon, CheckIcon, SearchIcon } from '../components/Icons';
import { getSupport, summarizeFeature, flagLabel, STATUS_LABELS } from '../utils/support';

const DEFAULT_BROWSERS = ['chrome', 'edge', 'firefox', 'safari'];
const STATUS_FILTERS = ['all', 'supported', 'partial', 'not', 'unknown', 'flag'];

function FeatureSearch({ features, selectedIds, onAdd }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    const compatible = features.filter((feature) => feature.compat);
    if (!term) return compatible.filter((feature) => manifest.featured.some((item) => item.id === feature.id)).slice(0, 6);
    const scored = [];
    for (const feature of compatible) {
      const title = feature.title.toLowerCase();
      const id = feature.id.toLowerCase();
      let score = -1;
      if (title === term) score = 0;
      else if (title.startsWith(term)) score = 1;
      else if (id.includes(term)) score = 2;
      else if (title.includes(term)) score = 3;
      else if ((feature.description || '').toLowerCase().includes(term)) score = 4;
      if (score >= 0 && !selectedIds.includes(feature.id)) scored.push({ feature, score });
    }
    return scored.sort((a, b) => a.score - b.score || a.feature.id.length - b.feature.id.length).slice(0, 8).map((item) => item.feature);
  }, [features, query, selectedIds]);

  return <div className="cl-feature-search">
    <div className="cl-feature-search-input"><SearchIcon size={20} /><input value={query} onChange={(event) => { setQuery(event.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => window.setTimeout(() => setOpen(false), 150)} placeholder="Search any feature to add to the comparison…" aria-label="Search features to compare" />{query && <button onClick={() => setQuery('')} aria-label="Clear feature search">×</button>}</div>
    {open && <div className="cl-feature-search-results">{results.length ? results.map((feature) => <button key={feature.id} onMouseDown={(event) => event.preventDefault()} onClick={() => { onAdd(feature.id); setQuery(''); setOpen(false); }}><span className="cl-feature-search-icon">{feature.section.slice(0, 1).toUpperCase()}</span><span><strong>{feature.title}</strong><small>{feature.id}</small></span><span className="cl-feature-search-add">Add +</span></button>) : <div className="cl-search-message">No compatible entries match “{query}”.</div>}</div>}
  </div>;
}

function DetailPanel({ detail, feature, browser, onClose, href }) {
  if (!detail || !feature || !browser) return null;
  const support = getSupport(feature, browser.id);
  const statement = support.primary;
  return <section className="cl-detail-panel" id="support-detail">
    <div className="cl-detail-panel-head"><div><span className="cl-eyebrow">SUPPORT STATEMENT</span><h2>{feature.title} <span>in</span> {browser.name}</h2><code>{feature.id} · {browser.id}</code></div><button onClick={onClose} aria-label="Close support details">×</button></div>
    <div className="cl-detail-status"><SupportPill status={support.status} /><strong>{support.version}</strong>{support.statements.length > 1 && <span>{support.statements.length} BCD statements</span>}</div>
    {statement ? <div className="cl-detail-grid">
      <div><span>Version added</span><strong>{statement.version_added === false ? 'Not supported' : String(statement.version_added ?? 'Unknown')}</strong></div>
      <div><span>Version removed</span><strong>{statement.version_removed || '—'}</strong></div>
      <div><span>Last supported</span><strong>{statement.version_last || '—'}</strong></div>
      <div><span>Partial implementation</span><strong>{statement.partial_implementation ? 'Yes' : 'No'}</strong></div>
      <div><span>Alternative name</span><strong>{statement.alternative_name || '—'}</strong></div>
      <div><span>Flags</span><strong>{Array.isArray(statement.flags) && statement.flags.length ? statement.flags.map(flagLabel).join(', ') : 'None'}</strong></div>
      <div><span>Implementation</span><strong>{statement.impl_url ? <a href={statement.impl_url} target="_blank" rel="noreferrer">{statement.impl_url} ↗</a> : '—'}</strong></div>
    </div> : <p className="cl-detail-empty">BCD has no support statement for this browser. This usually means unknown rather than explicitly unsupported.</p>}
    {support.notes.length > 0 && <div className="cl-detail-notes"><h3>Notes from BCD</h3>{support.notes.map((note, index) => <p key={index}>{String(note).replace(/<[^>]*>/g, '')}</p>)}</div>}
    <details className="cl-detail-raw"><summary>Raw support statement</summary><pre>{JSON.stringify(support.statements, null, 2)}</pre></details>
    <div className="cl-detail-actions"><Link className="button button-primary" to={href(feature.url)}>Open full support report <ArrowIcon /></Link><a className="button button-secondary" href={feature.compat?.mdn_url || 'https://github.com/mdn/browser-compat-data'} target="_blank" rel="noreferrer">MDN reference ↗</a></div>
  </section>;
}

export default function Compare() {
  const baseUrl = useBaseUrl('/');
  const featuresUrl = useBaseUrl('/data/features.json');
  const browsersUrl = useBaseUrl('/data/browsers.json');
  const location = useLocation();
  const href = (url) => `${baseUrl}${url.replace(/^\//, '')}`;
  const [features, setFeatures] = useState([]);
  const [browserData, setBrowserData] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [selectedFeatureIds, setSelectedFeatureIds] = useState([]);
  const [selectedBrowserIds, setSelectedBrowserIds] = useState(DEFAULT_BROWSERS);
  const [statusFilter, setStatusFilter] = useState('all');
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([fetch(featuresUrl), fetch(browsersUrl)])
      .then((responses) => {
        if (responses.some((response) => !response.ok)) throw new Error('Comparison data unavailable');
        return Promise.all(responses.map((response) => response.json()));
      })
      .then(([featureData, browserJson]) => {
        if (!active) return;
        setFeatures(featureData);
        setBrowserData(browserJson || {});
        setLoadError(false);
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [featuresUrl, browsersUrl]);

  const browserOptions = useMemo(() => {
    const entries = Object.entries(browserData);
    if (entries.length) return entries.map(([id, browser]) => ({ id, name: browser.name || id, slug: id.replace(/_/g, '-') }));
    return manifest.browsers;
  }, [browserData]);
  const browserById = useMemo(() => Object.fromEntries(browserOptions.map((browser) => [browser.id, browser])), [browserOptions]);
  const featureById = useMemo(() => Object.fromEntries(features.map((feature) => [feature.id, feature])), [features]);

  useEffect(() => {
    if (!features.length) return;
    const params = new URLSearchParams(location.search);
    const requestedFeature = params.get('feature');
    const requestedSection = params.get('section');
    const requestedBrowsers = params.get('browsers');
    let initialFeatures = [];
    if (requestedFeature && featureById[requestedFeature]?.compat) {
      initialFeatures = [requestedFeature];
    } else if (requestedSection) {
      initialFeatures = features.filter((feature) => feature.section === requestedSection && feature.compat).slice(0, 3).map((feature) => feature.id);
    }
    if (!initialFeatures.length) {
      initialFeatures = manifest.featured.map((feature) => feature.id).filter((id) => featureById[id] && featureById[id].compat).slice(0, 3);
    }
    setSelectedFeatureIds(initialFeatures);
    const requested = requestedBrowsers ? requestedBrowsers.split(',').filter((id) => browserById[id]) : [];
    setSelectedBrowserIds(requested.length ? requested : DEFAULT_BROWSERS.filter((id) => browserById[id]));
    setDetail(null);
  }, [features, location.search]); // browserById is stable once the static browser file loads

  const selectedFeatures = selectedFeatureIds.map((id) => featureById[id]).filter(Boolean);
  const visibleFeatures = selectedFeatures.filter((feature) => {
    if (statusFilter === 'all') return true;
    return selectedBrowserIds.some((id) => getSupport(feature, id).status === statusFilter);
  });
  const allBrowserIds = browserOptions.map((browser) => browser.id);
  const firstFeature = selectedFeatures[0];
  const firstSummary = firstFeature ? summarizeFeature(firstFeature, allBrowserIds) : null;

  const addFeature = (id) => setSelectedFeatureIds((current) => current.includes(id) ? current : [...current, id]);
  const removeFeature = (id) => {
    setSelectedFeatureIds((current) => current.filter((item) => item !== id));
    setDetail((current) => current && current.featureId === id ? null : current);
  };
  const toggleBrowser = (id) => setSelectedBrowserIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);

  return <Layout title="Compare browser support" description="Compare any MDN browser-compat-data feature across browsers and JavaScript runtimes.">
    <main className="cl-inner-page cl-compare-page">
      <section className="cl-page-hero cl-compare-hero"><div className="cl-section-width"><span className="cl-eyebrow">SIDE-BY-SIDE SUPPORT</span><h1>Compare with clarity.</h1><p>Add any feature, choose any browsers or runtimes, and inspect the exact BCD statement behind every result.</p><div className="cl-compare-hero-stats"><span><strong>{manifest.compatCount.toLocaleString('en-US')}</strong> compatible entries</span><span><strong>{manifest.browserCount}</strong> browsers & runtimes</span><span><strong>100%</strong> static data</span></div></div></section>
      <div className="cl-section-width cl-compare-content">
        {loadError && <div className="cl-error-state"><h2>Couldn’t load comparison data</h2><p>The static JSON files could not be fetched. Reload the page to try again.</p><button className="button button-primary" onClick={() => window.location.reload()}>Reload</button></div>}
        {loading && <div className="cl-loading-state cl-compare-loading"><span className="cl-spinner" /> Loading {manifest.compatCount.toLocaleString('en-US')} support statements…</div>}
        {!loading && !loadError && <>
          <section className="cl-compare-picker">
            <div className="cl-picker-heading"><div><span className="cl-step">01</span><div><h2>Choose features</h2><p>Search the complete BCD index. Add as many as you need.</p></div></div><Link to={href('/explore')}>Browse all entries <ArrowIcon size={14} /></Link></div>
            <FeatureSearch features={features} selectedIds={selectedFeatureIds} onAdd={addFeature} />
            <div className="cl-selected-features">{selectedFeatures.length ? selectedFeatures.map((feature) => <span className="cl-selected-feature" key={feature.id}><span><strong>{feature.title}</strong><small>{feature.sectionLabel}</small></span><button onClick={() => removeFeature(feature.id)} aria-label={`Remove ${feature.title}`}>×</button></span>) : <span className="cl-muted">Add a feature above to build your matrix.</span>}</div>
          </section>

          <section className="cl-compare-picker cl-browser-picker-section">
            <div className="cl-picker-heading"><div><span className="cl-step">02</span><div><h2>Choose browsers & runtimes</h2><p>All {manifest.browserCount} are available. Select all for a full platform matrix.</p></div></div><div className="cl-browser-picker-actions"><button onClick={() => setSelectedBrowserIds(allBrowserIds)}>Select all</button><button onClick={() => setSelectedBrowserIds(DEFAULT_BROWSERS.filter((id) => browserById[id]))}>Popular four</button><button onClick={() => setSelectedBrowserIds([])}>Clear</button></div></div>
            <div className="cl-browser-check-grid">{browserOptions.map((browser) => <label key={browser.id} className={selectedBrowserIds.includes(browser.id) ? 'selected' : ''}><input type="checkbox" checked={selectedBrowserIds.includes(browser.id)} onChange={() => toggleBrowser(browser.id)} /><span className={`cl-browser-dot cl-browser-${browser.id}`} /><span>{browser.name}</span><code>{browser.id}</code>{selectedBrowserIds.includes(browser.id) && <CheckIcon size={13} />}</label>)}</div>
          </section>

          {firstFeature && <section className="cl-support-summary"><div className="cl-support-summary-title"><span className="cl-eyebrow">FIRST FEATURE · ALL BROWSERS</span><h2>{firstFeature.title}</h2><Link to={href(firstFeature.url)}>Full report <ArrowIcon size={14} /></Link></div><div className="cl-support-summary-numbers">{['supported', 'partial', 'not', 'unknown', 'flag'].map((status) => <div key={status}><strong className={`cl-status-text-${status}`}>{firstSummary[status] || 0}</strong><span>{STATUS_LABELS[status]}</span></div>)}</div></section>}

          <section className="cl-matrix-section">
            <div className="cl-matrix-toolbar"><div><span className="cl-step">03</span><div><h2>Support matrix</h2><p>{visibleFeatures.length} feature{visibleFeatures.length === 1 ? '' : 's'} × {selectedBrowserIds.length} browser{selectedBrowserIds.length === 1 ? '' : 's'}</p></div></div><label className="cl-status-filter">Filter rows <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>{STATUS_FILTERS.map((status) => <option key={status} value={status}>{status === 'all' ? 'All support states' : STATUS_LABELS[status]}</option>)}</select></label></div>
            {selectedBrowserIds.length === 0 ? <div className="cl-empty-state"><h2>Select a browser to see support</h2><p>Use “Select all” or choose individual browsers above.</p></div> : visibleFeatures.length === 0 ? <div className="cl-empty-state"><h2>No rows match this filter</h2><p>Try another support state or add a feature.</p></div> : <div className="cl-table-scroll"><table className="cl-compare-table"><thead><tr><th>Feature</th>{selectedBrowserIds.map((id) => <th key={id}><Link to={href(browserById[id]?.url || `/docs/browsers/${id.replace(/_/g, '-')}/`)}>{browserById[id]?.name || id}</Link><code>{id}</code></th>)}</tr></thead><tbody>{visibleFeatures.map((feature) => <tr key={feature.id}><td className="cl-compare-feature-name"><Link to={href(feature.url)}>{feature.title}</Link><code>{feature.id}</code></td>{selectedBrowserIds.map((id) => { const support = getSupport(feature, id); return <td key={id}><button className={`cl-compare-cell support-${support.status}`} onClick={() => setDetail({ featureId: feature.id, browserId: id })} title={`${feature.title} in ${browserById[id]?.name || id}: ${support.version}`}><SupportPill status={support.status} /><code>{support.version}</code></button></td>; })}</tr>)}</tbody></table></div>}
            <p className="cl-matrix-hint">Select any cell to inspect versions, flags, alternatives, and notes.</p>
          </section>

          <DetailPanel detail={detail} feature={detail && featureById[detail.featureId]} browser={detail && browserById[detail.browserId]} onClose={() => setDetail(null)} href={href} />
        </>}
      </div>
    </main>
  </Layout>;
}
