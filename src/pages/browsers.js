import React, { useMemo, useState } from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import manifest from '../generated/manifest.json';
import { ArrowIcon, SearchIcon } from '../components/Icons';

export default function Browsers() {
  const baseUrl = useBaseUrl('/');
  const href = (url) => `${baseUrl}${url.replace(/^\//, '')}`;
  const [query, setQuery] = useState('');
  const browsers = useMemo(() => manifest.browsers.filter((browser) => {
    const term = query.trim().toLowerCase();
    return !term || browser.name.toLowerCase().includes(term) || browser.id.includes(term) || browser.engine.toLowerCase().includes(term);
  }), [query]);

  return (
    <Layout title="Browsers & runtimes" description="Browser and JavaScript runtime release histories from MDN browser-compat-data.">
      <main className="cl-inner-page cl-browsers-page">
        <section className="cl-page-hero cl-browser-hero"><div className="cl-section-width"><span className="cl-eyebrow">BROWSER DIRECTORY</span><h1>Every browser.<br /><em>Every release.</em></h1><p>Release dates, engines, flags, and compatibility context for {manifest.browserCount} browsers and JavaScript runtimes.</p><div className="cl-browser-hero-actions"><Link className="button cl-button-lime" to={href('/compare')}>Compare browsers <ArrowIcon /></Link><a className="cl-cta-secondary" href={href('/data/bcd.json')}>Raw browser data</a></div></div></section>
        <div className="cl-section-width cl-browser-content">
          <div className="cl-browser-toolbar"><div><h2>Browser & runtime directory</h2><p>Select a browser for its complete release history.</p></div><div className="cl-explore-search"><SearchIcon /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter browsers or engines…" aria-label="Filter browsers" /></div></div>
          <div className="cl-browser-directory-grid">
            {browsers.map((browser) => <article className="cl-browser-directory-card" key={browser.id}>
              <div className="cl-browser-directory-card-head"><span className={`cl-browser-avatar cl-browser-${browser.id}`}>{browser.name.slice(0, 1)}</span><div><h3>{browser.name}</h3><code>{browser.id}</code></div><Link to={href(browser.url)} aria-label={`Open ${browser.name}`}><ArrowIcon /></Link></div>
              <div className="cl-browser-directory-stats"><div><strong>{browser.releaseCount}</strong><span>releases</span></div><div><strong>{browser.latestVersion}</strong><span>latest recorded</span></div><div><strong>{browser.engine}</strong><span>engine</span></div></div>
              <div className="cl-browser-directory-meta"><span>{browser.latestReleaseDate}</span><span>{browser.acceptsFlags ? 'Flags supported' : 'No flag support'}</span></div>
              <div className="cl-browser-directory-actions"><Link to={href(browser.url)}>Release history <ArrowIcon size={14} /></Link><Link to={href(`/compare?browsers=${encodeURIComponent(browser.id)}`)}>Compare</Link></div>
            </article>)}
          </div>
          {browsers.length === 0 && <div className="cl-empty-state"><h2>No browsers found</h2><p>Try another name or engine.</p></div>}
        </div>
      </main>
    </Layout>
  );
}
