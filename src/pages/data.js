import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import manifest from '../generated/manifest.json';
import { ArrowIcon, CodeIcon, LayersIcon } from '../components/Icons';

export default function DataPage() {
  const baseUrl = useBaseUrl('/');
  const href = (url) => `${baseUrl}${url.replace(/^\//, '')}`;
  const downloads = [
    { file: 'bcd.json', title: 'Complete BCD dataset', description: 'The full upstream JSON, including browser releases, metadata, grouping nodes, and every support statement.', size: '21 MB' },
    { file: 'features.json', title: 'Feature query index', description: 'A flattened index of every generated feature page with its compatibility object for offline queries.', size: '29 MB' },
    { file: 'search-index.json', title: 'Search index', description: 'Lightweight titles, paths, descriptions, and support summaries used by search and Explorer.', size: '7.6 MB' },
    { file: 'browsers.json', title: 'Browser data', description: 'The upstream browser and runtime release records in their original shape.', size: '303 KB' },
  ];
  return <Layout title="Dataset & schema" description="Download and understand the complete MDN browser-compat-data snapshot used by this site.">
    <main className="cl-inner-page cl-data-page">
      <section className="cl-page-hero cl-data-hero"><div className="cl-section-width"><span className="cl-eyebrow">OPEN DATA · NO BLACK BOX</span><h1>The dataset behind<br /><em>every answer.</em></h1><p>This site is generated from the official MDN browser-compat-data package. Download the exact static snapshot or explore its schema.</p><div className="cl-browser-hero-actions"><a className="button cl-button-lime" href={href('/data/bcd.json')} download>Download full JSON <ArrowIcon /></a><a className="cl-cta-secondary" href="https://github.com/mdn/browser-compat-data" target="_blank" rel="noreferrer">Upstream on GitHub ↗</a></div></div></section>
      <div className="cl-section-width cl-data-content">
        <section className="cl-data-stats"><div><strong>{manifest.featureCount.toLocaleString('en-US')}</strong><span>generated entries</span></div><div><strong>{manifest.compatCount.toLocaleString('en-US')}</strong><span>support statements</span></div><div><strong>{manifest.browserCount}</strong><span>browsers & runtimes</span></div><div><strong>v{manifest.version}</strong><span>BCD package version</span></div></section>
        <section className="cl-download-section"><div className="cl-section-heading"><div><span className="cl-eyebrow">STATIC FILES</span><h2>Download the data</h2></div><span className="cl-data-note">Generated at build time · no API required</span></div><div className="cl-download-grid">{downloads.map((item) => <a className="cl-download-card" href={href(`/data/${item.file}`)} download key={item.file}><span className="cl-download-icon"><CodeIcon /></span><div><h3>{item.title}</h3><p>{item.description}</p><code>/data/{item.file} · {item.size}</code></div><ArrowIcon /></a>)}</div></section>
        <section className="cl-schema-section"><div className="cl-section-heading"><div><span className="cl-eyebrow">SCHEMA GUIDE</span><h2>Read a BCD entry</h2></div></div><div className="cl-schema-grid"><div><code>__compat</code><h3>Compatibility object</h3><p>The support statement for this exact feature node. Grouping nodes may have children as well as their own statement.</p></div><div><code>support</code><h3>Browser statements</h3><p>Keyed by browser ID. A value can be one statement or an array when support changed over time.</p></div><div><code>version_added</code><h3>Version & availability</h3><p>A version string, <code>false</code> for unsupported, or <code>null</code> for unknown. Also includes removed and last-supported versions.</p></div><div><code>notes & flags</code><h3>Important edge cases</h3><p>Notes, partial implementations, alternative names, prefixes, and required flags are preserved on every page.</p></div></div><div className="cl-schema-example"><div className="cl-schema-example-head"><span className="cl-window-dots">● ● ●</span><span>example BCD statement</span><span>JSON</span></div><pre>{`{
  "__compat": {
    "description": "AbortController() constructor",
    "support": {
      "chrome": { "version_added": "66" },
      "firefox": { "version_added": "57" },
      "ie": { "version_added": false }
    },
    "status": { "standard_track": true }
  }
}`}</pre></div></section>
        <section className="cl-collections-section"><div className="cl-section-heading"><div><span className="cl-eyebrow">COLLECTIONS</span><h2>Twelve ways into the dataset</h2></div></div><div className="cl-collection-table">{manifest.sections.map((section) => <Link to={href(section.url)} key={section.id}><span className={`cl-section-dot cl-tone-${section.id}`} /><strong>{section.label}</strong><code>{section.id}</code><span>{section.count.toLocaleString('en-US')} entries</span><ArrowIcon size={14} /></Link>)}</div></section>
        <section className="cl-data-source"><LayersIcon size={28} /><div><h2>Generated from the source of truth</h2><p>BCD package <code>@mdn/browser-compat-data@{manifest.version}</code> · dataset timestamp <code>{manifest.timestamp}</code></p><p>The site is a static Docusaurus build. GitHub Pages hosts the generated HTML and JSON; there is no runtime backend.</p></div><a href="https://github.com/mdn/browser-compat-data" target="_blank" rel="noreferrer">View upstream <ArrowIcon /></a></section>
      </div>
    </main>
  </Layout>;
}
