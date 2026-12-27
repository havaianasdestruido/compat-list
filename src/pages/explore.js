import React, { useEffect, useMemo, useState } from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import { useLocation } from '@docusaurus/router';
import manifest from '../generated/manifest.json';
import { ArrowIcon, SearchIcon } from '../components/Icons';

const PAGE_SIZE = 100;

export default function Explore() {
  const baseUrl = useBaseUrl('/');
  const dataUrl = useBaseUrl('/data/search-index.json');
  const location = useLocation();
  const href = (url) => `${baseUrl}${url.replace(/^\//, '')}`;
  const [index, setIndex] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [section, setSection] = useState('all');
  const [page, setPage] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setQuery(params.get('q') || '');
    setSection(params.get('section') || 'all');
    setPage(0);
  }, [location.search]);

  useEffect(() => {
    let active = true;
    fetch(dataUrl)
      .then((response) => {
        if (!response.ok) throw new Error('Could not load feature index');
        return response.json();
      })
      .then((data) => { if (active) setIndex(data); })
      .catch(() => { if (active) setIndex([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [dataUrl]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return index.filter((item) => {
      if (section !== 'all' && item.section !== section) return false;
      if (!term) return true;
      return item.id.toLowerCase().includes(term) || item.title.toLowerCase().includes(term) || (item.description || '').toLowerCase().includes(term);
    });
  }, [index, query, section]);

  useEffect(() => { setPage(0); }, [query, section]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(currentPage * PAGE_SIZE, currentPage * PAGE_SIZE + PAGE_SIZE);
  const selectedSection = manifest.sections.find((item) => item.id === section);

  return (
    <Layout title="Explore features" description="Search every MDN browser-compat-data feature and grouping entry.">
      <main className="cl-inner-page cl-explore-page">
        <section className="cl-page-hero">
          <div className="cl-section-width">
            <span className="cl-eyebrow">THE COMPLETE INDEX</span>
            <h1>Explore every entry.</h1>
            <p>Search {manifest.featureCount.toLocaleString('en-US')} feature and grouping pages across {manifest.sections.length} technology collections.</p>
          </div>
        </section>
        <div className="cl-section-width cl-explore-layout">
          <aside className="cl-explore-filters">
            <div className="cl-filter-title">Collections <span>{manifest.sections.length}</span></div>
            <button className={section === 'all' ? 'active' : ''} onClick={() => setSection('all')}><span>All technologies</span><span>{manifest.featureCount.toLocaleString('en-US')}</span></button>
            {manifest.sections.map((item) => <button key={item.id} className={section === item.id ? 'active' : ''} onClick={() => setSection(item.id)}><span><i className={`cl-section-dot cl-tone-${item.id}`} />{item.label}</span><span>{item.count.toLocaleString('en-US')}</span></button>)}
            <div className="cl-filter-note"><strong>Looking for a browser?</strong><p>Open the browser directory for release histories and engine details.</p><Link to={href('/browsers')}>Browse browsers <ArrowIcon size={14} /></Link></div>
          </aside>
          <section className="cl-explore-results">
            <div className="cl-explore-toolbar">
              <div className="cl-explore-search"><SearchIcon /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter by name, path, or description…" aria-label="Filter features" />{query && <button onClick={() => setQuery('')} aria-label="Clear search">×</button>}</div>
              <span className="cl-result-count">{loading ? 'Loading…' : `${filtered.length.toLocaleString('en-US')} results`}</span>
            </div>
            {selectedSection && <div className="cl-active-filter"><span>Collection: <strong>{selectedSection.label}</strong></span><button onClick={() => setSection('all')}>Clear filter ×</button></div>}
            <div className="cl-feature-list">
              {visible.map((item) => {
                const summary = item.supportSummary || {};
                const supported = (summary.supported || 0) + (summary.flag || 0);
                return <article className="cl-feature-list-row" key={item.id}>
                  <div className="cl-feature-list-main"><div className="cl-feature-list-title"><Link to={href(item.url)}>{item.title}</Link><span className={`cl-section-badge cl-tone-${item.section}`}>{item.section}</span></div><code>{item.id}</code><p>{item.description || (item.hasChildren ? 'Grouping entry — open its children for individual support statements.' : 'No description supplied in this BCD entry.')}</p></div>
                  <div className="cl-feature-list-support"><strong>{!item.hasCompat ? 'Group' : `${supported}/${manifest.browserCount}`}</strong><span>{!item.hasCompat ? 'children' : 'browsers supported'}</span><div><i className="cl-support-dot supported" />{summary.supported || 0}<i className="cl-support-dot partial" />{summary.partial || 0}<i className="cl-support-dot not" />{summary.not || 0}</div></div>
                  <div className="cl-feature-list-actions"><Link to={href(`/compare?feature=${encodeURIComponent(item.id)}`)} title="Compare this feature"><ArrowIcon /></Link><Link to={href(item.url)} title="Open full report"><ArrowIcon /></Link></div>
                </article>;
              })}
              {!loading && visible.length === 0 && <div className="cl-empty-state"><SearchIcon size={28} /><h2>No matching entries</h2><p>Try a shorter term or choose another collection.</p><button className="button button-primary" onClick={() => { setQuery(''); setSection('all'); }}>Reset filters</button></div>}
              {loading && <div className="cl-loading-state"><span className="cl-spinner" /> Loading the complete index…</div>}
            </div>
            {!loading && filtered.length > PAGE_SIZE && <div className="cl-pagination"><button disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>← Previous</button><span>Page {currentPage + 1} of {pageCount.toLocaleString('en-US')}</span><button disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)}>Next →</button></div>}
          </section>
        </div>
      </main>
    </Layout>
  );
}
