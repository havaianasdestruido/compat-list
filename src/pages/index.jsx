import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import SearchBox from '../components/bcd/SearchBox';
import {useBcdMeta} from '../components/bcd/useMeta';
import {entryHref, percent} from '../components/bcd/format';
import {BrowserAvatar, CoverageBar} from '../components/bcd/primitives';

function HeroStat({value, label}) {
  return (
    <div className="bcd-hero__stat">
      <span className="bcd-hero__value">{value}</span>
      <span className="bcd-hero__label">{label}</span>
    </div>
  );
}

export default function Home() {
  const {siteConfig} = useDocusaurusContext();
  const meta = useBcdMeta();
  const counts = meta.counts;

  return (
    <Layout
      title="Browser compatibility data, fully browsable"
      description="Every entry of MDN browser-compat-data as its own page: browser support, release dates, flags, prefixes and comparisons.">
      <header className="bcd-hero">
        <div className="container">
          <p className="bcd-hero__eyebrow">
            MDN browser-compat-data {meta.meta.bcdVersion ? `v${meta.meta.bcdVersion}` : ''} ·{' '}
            {meta.meta.bcdTimestamp ? new Date(meta.meta.bcdTimestamp).toISOString().slice(0, 10) : ''}
          </p>
          <h1 className="bcd-hero__title">
            Every web feature,
            <br />
            every browser, one page each.
          </h1>
          <p className="bcd-hero__subtitle">
            {counts.entries?.toLocaleString?.('en-US') ?? counts.entries} compatibility entries across{' '}
            {counts.categories} categories and {counts.browsers} browsers, generated straight from the MDN data set —
            support tables, release dates, flags, prefixes and a JSON API.
          </p>
          <div className="bcd-hero__search">
            <SearchBox autoFocus />
          </div>
          <div className="bcd-hero__stats">
            <HeroStat value={counts.entries?.toLocaleString?.('en-US') ?? counts.entries} label="feature pages" />
            <HeroStat value={counts.browsers} label="browsers & runtimes" />
            <HeroStat value={counts.releases?.toLocaleString?.('en-US') ?? counts.releases} label="releases tracked" />
            <HeroStat value={counts.experimental?.toLocaleString?.('en-US') ?? counts.experimental} label="experimental" />
          </div>
        </div>
      </header>

      <main className="container bcd-home">
        <section className="bcd-section">
          <div className="bcd-section__head">
            <h2>Browse by category</h2>
            <Link to="/stats">Dataset statistics →</Link>
          </div>
          <div className="bcd-grid bcd-grid--categories">
            {meta.categories.map((category) => (
              <Link key={category.id} to={entryHref(category.id)} className="bcd-card">
                <span className="bcd-card__emoji">{category.emoji}</span>
                <span className="bcd-card__title">{category.label}</span>
                <span className="bcd-card__meta">
                  {(category.entries ?? 0).toLocaleString('en-US')} features
                  {category.experimental ? ` · ${category.experimental} experimental` : ''}
                </span>
                <span className="bcd-card__description">{category.description}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="bcd-section">
          <div className="bcd-section__head">
            <h2>Browser coverage</h2>
            <Link to="/browsers">All browser profiles →</Link>
          </div>
          <div className="bcd-grid bcd-grid--browsers">
            {meta.browsers.map((browser) => {
              const total = browser.full + browser.partial + browser.none + browser.unknown;
              return (
                <Link key={browser.id} to={`/browsers/${browser.id}`} className="bcd-card bcd-card--browser">
                  <div className="bcd-card__row">
                    <BrowserAvatar browser={browser} />
                    <span className="bcd-card__title">{browser.name}</span>
                    <span className="bcd-card__percent">{percent(browser.full, total || 1)}%</span>
                  </div>
                  <CoverageBar
                    full={browser.full}
                    partial={browser.partial}
                    none={browser.none}
                    unknown={browser.unknown}
                  />
                  <span className="bcd-card__meta">
                    {browser.full.toLocaleString('en-US')} fully supported · {browser.partial} partial
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="bcd-section">
          <h2>Tools</h2>
          <div className="bcd-grid bcd-grid--tools">
            <Link to="/search" className="bcd-card bcd-card--tool">
              <span className="bcd-card__title">🔍 Search</span>
              <span className="bcd-card__description">
                Fuzzy search over all {counts.entries?.toLocaleString?.('en-US') ?? counts.entries} identifiers, with a
                three-state support summary for every hit.
              </span>
            </Link>
            <Link to="/tools/compare" className="bcd-card bcd-card--tool">
              <span className="bcd-card__title">⚖️ Feature comparison</span>
              <span className="bcd-card__description">
                Put several features side by side and compare the support state of all 17 browsers in one matrix.
              </span>
            </Link>
            <Link to="/tools/support-lookup" className="bcd-card bcd-card--tool">
              <span className="bcd-card__title">🎯 “Can I use this in…”</span>
              <span className="bcd-card__description">
                Pick a browser and a version to list everything it ships — or everything it is missing.
              </span>
            </Link>
            <Link to="/tools/browser-diff" className="bcd-card bcd-card--tool">
              <span className="bcd-card__title">🆚 Browser diff</span>
              <span className="bcd-card__description">
                Compare two browsers feature by feature: what does A support that B does not?
              </span>
            </Link>
            <Link to="/stats" className="bcd-card bcd-card--tool">
              <span className="bcd-card__title">📊 Statistics</span>
              <span className="bcd-card__description">
                Counts per category and per browser, experimental and deprecated shares, data freshness.
              </span>
            </Link>
            <Link to="/docs/json-api" className="bcd-card bcd-card--tool">
              <span className="bcd-card__title">🔌 JSON API</span>
              <span className="bcd-card__description">
                One static JSON document per entry — perfect for scripts, CI checks and AI tooling.
              </span>
            </Link>
          </div>
        </section>

        <section className="bcd-section bcd-prose">
          <h2>What is on every page?</h2>
          <div className="bcd-grid bcd-grid--two">
            <div>
              <h3>Support, not just yes/no</h3>
              <p>
                Every page lists the state of all {counts.browsers} browsers and runtimes: full support, partial
                implementations, prefixed names, flags that must be enabled, ranges that were removed again, and the
                release date of the version that introduced the feature.
              </p>
              <h3>Release dates included</h3>
              <p>
                Versions are joined with the release tables of browser-compat-data, so “Chrome 66” also tells you
                <em> when</em> that was: 17 April 2018.
              </p>
            </div>
            <div>
              <h3>Comparisons and tools</h3>
              <p>
                Besides the raw matrix you get timelines (who shipped it first), per category coverage for each
                browser, a comparison tool for arbitrary feature sets and a browser diff.
              </p>
              <h3>Built for automation</h3>
              <p>
                The whole data set is published as static JSON under <code>/api/</code>. See the{' '}
                <Link to="/docs/json-api">JSON API documentation</Link> for the schema and endpoints.
              </p>
            </div>
          </div>
        </section>

        <p className="bcd-muted bcd-footnote">
          Data source: <a href="https://github.com/mdn/browser-compat-data">mdn/browser-compat-data</a> (CC0). This site
          is a static rendering and is not affiliated with MDN or Mozilla. Site built with{' '}
          <a href="https://docusaurus.io">Docusaurus</a>.
        </p>
      </main>
    </Layout>
  );
}
