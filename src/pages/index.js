import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import SearchBox from '../components/SearchBox';
import SupportPill from '../components/SupportPill';
import { ArrowIcon, CheckIcon, CodeIcon, LayersIcon } from '../components/Icons';
import { getSupport } from '../utils/support';
import manifest from '../generated/manifest.json';

const SECTION_SHORT = {
  api: 'API', css: 'CSS', html: 'HTML', javascript: 'JS', svg: 'SVG',
  webextensions: 'EXT', http: 'HTTP', webdriver: 'WD', webassembly: 'WASM',
  mathml: 'MML', manifests: 'MAN', mediatypes: 'MED',
};

const PRIMARY_BROWSERS = ['chrome', 'edge', 'firefox', 'safari'];

export default function Home() {
  const baseUrl = useBaseUrl('/');
  const href = (url) => `${baseUrl}${url.replace(/^\//, '')}`;
  const browserById = Object.fromEntries(manifest.browsers.map((browser) => [browser.id, browser]));

  return (
    <Layout
      title="Browser support, without the guesswork"
      description="Explore every entry from MDN browser-compat-data, compare browser support, and ship with confidence."
    >
      <main className="cl-home">
        <section className="cl-hero">
          <div className="cl-hero-grid" />
          <div className="cl-hero-inner">
            <div className="cl-hero-copy">
              <div className="cl-eyebrow cl-eyebrow-light"><span className="cl-live-dot" /> MDN Browser Compat Data <span className="cl-version">v{manifest.version}</span></div>
              <h1>Know what works.<br /><em>Before you ship.</em></h1>
              <p className="cl-hero-description">A complete, searchable atlas of web platform compatibility. Every API, CSS rule, JavaScript feature, and browser release — in one place.</p>
              <SearchBox variant="hero" placeholder="Try “AbortController”, “:has”, or “Array.at”" />
              <div className="cl-hero-proof">
                <span><CheckIcon /> No account needed</span>
                <span><CheckIcon /> Static & fast</span>
                <span><CheckIcon /> Open data</span>
              </div>
            </div>
            <div className="cl-hero-visual" aria-label="Example browser support matrix">
              <div className="cl-matrix-window">
                <div className="cl-matrix-window-bar"><span className="cl-window-dots">● ● ●</span><span>support / preview</span><span className="cl-matrix-live">LIVE DATA</span></div>
                <div className="cl-matrix-feature"><span className="cl-matrix-icon">&lt;/&gt;</span><div><strong>AbortController</strong><small>Web API · api/AbortController</small></div><span className="cl-matrix-check"><CheckIcon /></span></div>
                <div className="cl-matrix-labels"><span>Browser</span><span>Support</span><span>Since</span></div>
                {PRIMARY_BROWSERS.map((id) => {
                  const feature = manifest.featured.find((item) => item.id === 'api/AbortController') || manifest.featured[0];
                  const support = feature ? getSupport(feature, id) : { status: 'unknown', version: '—' };
                  const browser = browserById[id];
                  return <div className="cl-matrix-row" key={id}><span><i className={`cl-browser-dot cl-browser-${id}`} />{browser ? browser.name : id}</span><SupportPill status={support.status} /><code>{support.version}</code></div>;
                })}
                <div className="cl-matrix-footer"><span className="cl-live-dot" /> Updated from the official BCD dataset <ArrowIcon size={14} /></div>
              </div>
              <div className="cl-floating-note"><CodeIcon /><span><strong>21k+ entries</strong><small>one source of truth</small></span></div>
            </div>
          </div>
        </section>

        <section className="cl-stats-strip">
          <div><strong>{manifest.featureCount.toLocaleString('en-US')}</strong><span>feature & grouping pages</span></div>
          <div><strong>{manifest.compatCount.toLocaleString('en-US')}</strong><span>compatibility statements</span></div>
          <div><strong>{manifest.browserCount}</strong><span>browsers & runtimes</span></div>
          <div><strong>{manifest.sections.length}</strong><span>data collections</span></div>
        </section>

        <section className="cl-home-section cl-section-width">
          <div className="cl-section-heading"><div><span className="cl-eyebrow">EXPLORE THE ATLAS</span><h2>Start with a technology</h2></div><Link to={href('/explore')}>View all features <ArrowIcon /></Link></div>
          <div className="cl-section-grid">
            {manifest.sections.map((section) => (
              <Link className={`cl-section-card cl-section-${section.id}`} to={href(section.url)} key={section.id}>
                <div className="cl-section-card-top"><span className="cl-section-short">{SECTION_SHORT[section.id] || section.id.slice(0, 3).toUpperCase()}</span><ArrowIcon /></div>
                <h3>{section.label}</h3><p>{section.description}</p>
                <span className="cl-section-count">{section.count.toLocaleString('en-US')} entries</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="cl-home-section cl-featured-section">
          <div className="cl-section-width">
            <div className="cl-section-heading"><div><span className="cl-eyebrow">QUICK CHECK</span><h2>Popular features, clearly compared</h2></div><Link to={href('/compare')}>Open comparison tool <ArrowIcon /></Link></div>
            <div className="cl-featured-grid">
              {manifest.featured.map((feature) => (
                <article className="cl-feature-card" key={feature.id}>
                  <div className="cl-feature-card-top"><span className="cl-feature-section">{feature.sectionLabel}</span><Link to={href(`/compare?feature=${encodeURIComponent(feature.id)}`)} aria-label={`Compare ${feature.title}`}><ArrowIcon /></Link></div>
                  <Link to={href(feature.url)}><h3>{feature.title}</h3></Link>
                  <p>{feature.description || `Explore the complete support statement for ${feature.id}.`}</p>
                  <div className="cl-feature-card-path"><code>{feature.id}</code></div>
                  <div className="cl-feature-card-browsers">
                    {PRIMARY_BROWSERS.map((id) => {
                      const support = getSupport(feature, id);
                      return <span key={id} title={`${browserById[id]?.name || id}: ${support.version}`}><i className={`cl-browser-dot cl-browser-${id}`} />{browserById[id]?.name === 'Internet Explorer' ? 'IE' : (browserById[id]?.name || id).split(' ')[0]}<SupportPill status={support.status} label={support.status === 'supported' ? '✓' : support.status === 'not' ? '×' : support.status === 'partial' ? '◐' : '?'} /></span>;
                    })}
                  </div>
                  <Link className="cl-feature-card-link" to={href(feature.url)}>Full support report <ArrowIcon size={14} /></Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="cl-section-width cl-workflow-section">
          <div className="cl-section-heading"><div><span className="cl-eyebrow">BUILT FOR REAL WORKFLOWS</span><h2>From question to answer, faster</h2></div></div>
          <div className="cl-workflow-grid">
            <div><span className="cl-workflow-number">01</span><h3>Ship with confidence</h3><p>Check support before choosing an API, polyfill, or fallback for your next release.</p></div>
            <div><span className="cl-workflow-number">02</span><h3>Audit legacy support</h3><p>See exact versions, removed support, partial implementations, and browser notes.</p></div>
            <div><span className="cl-workflow-number">03</span><h3>Compare every runtime</h3><p>Browsers, mobile webviews, Node.js, Deno, and Bun — side by side.</p></div>
            <div><span className="cl-workflow-number">04</span><h3>Inspect the source</h3><p>Every page retains the raw BCD JSON, so no note or edge case gets lost.</p></div>
          </div>
        </section>

        <section className="cl-section-width cl-cta-wrap">
          <div className="cl-cta">
            <div><span className="cl-eyebrow cl-eyebrow-light">READY WHEN YOU ARE</span><h2>One feature. Every browser.<br />The answer in seconds.</h2><p>Search the complete atlas or build a side-by-side comparison.</p></div>
            <div className="cl-cta-actions"><Link className="button cl-button-lime" to={href('/compare')}>Compare browsers <ArrowIcon /></Link><Link className="cl-cta-secondary" to={href('/data')}>Inspect the dataset</Link></div>
            <div className="cl-cta-orbit"><LayersIcon size={54} /></div>
          </div>
        </section>
      </main>
    </Layout>
  );
}
