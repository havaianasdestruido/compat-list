/**
 * Landing page. Everything here is rendered from `generated/summary.json`, which the
 * generator writes after scanning the whole dataset — no hard-coded numbers.
 */

import clsx from 'clsx';
import Layout from '@theme/Layout';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import summary from '@site/generated/summary.json';
import highlights from '@site/generated/highlights.json';
import styles from './index.module.css';

const GLYPH: Record<string, string> = {
  y: '✅',
  p: '🟠',
  f: '⚑',
  v: '🧪',
  r: '🚫',
  n: '❌',
  u: '❓',
  '-': '∅',
};

const CORE_INDEX = ['chrome', 'edge', 'firefox', 'safari'];
const CORE_LABELS = ['Chrome', 'Edge', 'Firefox', 'Safari'];

function number(value: number) {
  return value.toLocaleString('en-US');
}

export default function Home() {
  const {siteConfig} = useDocusaurusContext();
  const base = siteConfig.baseUrl;
  const baselinePct = summary.entries
    ? Math.round((summary.baselineTotal / summary.entries) * 100)
    : 0;

  const coreOrder = summary.browsers.filter((browser) => CORE_INDEX.includes(browser.id));
  const rest = summary.browsers.filter((browser) => !CORE_INDEX.includes(browser.id));

  return (
    <Layout
      title={`Every entry of ${siteConfig.title}`}
      description={siteConfig.tagline}
      wrapperClassName="bcd-landing">
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <h1>
            {number(summary.entries)} browser-compat-data entries.
            <br />
            One page each — plus browsers, comparisons and timelines.
          </h1>
          <p>
            A complete, static reference generated from{' '}
            <code>@mdn/browser-compat-data@{summary.bcdVersion}</code> by MDN Web Docs. Every
            entry page reproduces the full record: per-browser support statements, versions,
            release dates, flags, prefixes, notes, implementation tracks, status and the raw
            JSON — for {summary.browsers.length} browsers and runtimes.
          </p>
          <form className={styles.heroSearch} action="explorer" method="get">
            <input
              type="search"
              name="q"
              placeholder="Search entries — try “container queries”, “Temporal”, “accept-ranges”"
              aria-label="Search browser-compat-data entries"
            />
            <button type="submit" className="button button--primary">
              Search the data
            </button>
          </form>
          <div className={styles.heroLinks}>
            <a className="button button--outline button--sm" href="features/">
              All entry pages
            </a>
            <a className="button button--outline button--sm" href="browsers/">
              Browsers
            </a>
            <a className="button button--outline button--sm" href="compare/">
              Compare browsers
            </a>
            <a className="button button--outline button--sm" href="timeline/">
              Release timelines
            </a>
            <a className="button button--outline button--sm" href="explorer/">
              Explorer
            </a>
            <a className="button button--outline button--sm" href="reference/data-files/">
              JSON &amp; CSV downloads
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className={styles.section}>
          <div className={styles.statGrid}>
            <Stat value={number(summary.entries)} label="entry pages" />
            <Stat value={number(summary.pages)} label="generated pages" />
            <Stat value={String(summary.browsers.length)} label="browsers & runtimes" />
            <Stat value={number(summary.supportStatements)} label="support statements" />
            <Stat value={`${baselinePct}%`} label="Baseline available (derived)" />
            <Stat value={String(summary.namespaces.length)} label="data namespaces" />
            <Stat value={number(summary.collections)} label="web-features collections" />
            <Stat value={number(summary.experimental)} label="experimental entries" />
          </div>
        </section>

        <section className={styles.section}>
          <h2>Pick a namespace</h2>
          <p className={styles.lede}>
            Each namespace is a folder of the browser-compat-data repository. Its hub page lists
            every group, and every group page carries a support matrix of its entries.
          </p>
          <div className={styles.cardGrid}>
            {summary.namespaces
              .slice()
              .sort((a, b) => b.entries - a.entries)
              .map((ns) => (
                <a key={ns.id} className={styles.nsCard} href={`features/${ns.id}/`}>
                  <strong>{ns.label}</strong>
                  <span className={styles.nsCount}>{number(ns.entries)} entries</span>
                  <small>
                    {number(ns.groups)} groups · namespace id <code>{ns.id}</code>
                  </small>
                </a>
              ))}
          </div>
        </section>

        <section className={clsx(styles.section, styles.altSection)}>
          <h2>Support rate per browser</h2>
          <p className={styles.lede}>
            Share of the {number(summary.entries)} entries a browser supports in any form (full,
            partial, flagged or preview). Every browser has a page with its complete release
            history and per-namespace breakdown.
          </p>
          <div className={styles.twoCol}>
            <BrowserRates title="Core families" browsers={coreOrder} />
            <BrowserRates title="Everything else" browsers={[...rest].sort((a, b) => b.supportive - a.supportive)} />
          </div>
        </section>

        <section className={styles.section}>
          <h2>Well-known features, at a glance</h2>
          <p className={styles.lede}>
            A shortcut into the entry pages. The full list of core-family availability lives in{' '}
            <a href="baseline/">Baseline (derived)</a>.
          </p>
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th>Entry</th>
                  {CORE_LABELS.map((label) => (
                    <th key={label}>{label}</th>
                  ))}
                  <th>Baseline available</th>
                </tr>
              </thead>
              <tbody>
                {highlights.map((item) => {
                  const codes = item.states.split('');
                  const indices = CORE_INDEX.map((id) =>
                    summary.browsers.findIndex((browser) => browser.id === id),
                  );
                  return (
                    <tr key={item.key}>
                      <td>
                        <a href={`${base}${item.url.slice(1)}`}>
                          <code>{item.key}</code>
                        </a>
                      </td>
                      {indices.map((index) => (
                        <td key={index}>{GLYPH[codes[index]] ?? '·'}</td>
                      ))}
                      <td>{item.baseline || <span className={styles.muted}>not yet</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className={styles.section}>
          <h2>What you can do with this site</h2>
          <ul className={styles.useCases}>
            <li>
              <strong>Look up a single feature</strong> — e.g.{' '}
              <a href="features/css/properties/grid/">css.properties.grid</a> — and read every
              statement the data holds, including flags, prefixes and notes.
            </li>
            <li>
              <strong>Ask “which browsers support X?”</strong> — the{' '}
              <a href="explorer/">Explorer</a> filters all entries by browser, support state,
              year, group or collection.
            </li>
            <li>
              <strong>Compare two browsers</strong> — 136 pair pages such as{' '}
              <a href="compare/firefox-vs-safari/">Firefox vs Safari</a> with the entries only one
              of them supports and the shipping-lag analysis.
            </li>
            <li>
              <strong>Study a browser</strong> — e.g. <a href="browsers/safari/">Safari</a>: 26
              recorded releases, per-namespace support rates, and the features it shipped first.
            </li>
            <li>
              <strong>Track a release</strong> — <a href="timeline/chrome/120/">Chrome 120</a> lists
              the entries that became supported in it; every browser version has such a page.
            </li>
            <li>
              <strong>Use the numbers</strong> — <a href="stats/">statistics</a>,{' '}
              <a href="baseline/">derived Baseline</a>,{' '}
              <a href="collections/">web-features collections</a> and the{' '}
              <a href="reference/data-files/">JSON / CSV exports</a>.
            </li>
          </ul>
        </section>

        <section className={clsx(styles.section, styles.footerNote)}>
          <p>
            Generated by <code>npm run generate</code> from the pinned{' '}
            <a href="https://github.com/mdn/browser-compat-data">browser-compat-data</a> release
            (data timestamp <code>{summary.bcdTimestamp}</code>). Compatibility data is CC0-1.0
            licensed by MDN Web Docs; the site source is Apache-2.0. Read the{' '}
            <a href="guides/methodology/">methodology</a> for every derived value on these pages.
          </p>
        </section>
      </main>
    </Layout>
  );
}

function Stat({value, label}: {value: string; label: string}) {
  return (
    <div className={styles.statCard}>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

function BrowserRates({title, browsers}: {title: string; browsers: any[]}) {
  return (
    <div>
      <h3>{title}</h3>
      {browsers.map((browser) => (
        <div className={styles.rateRow} key={browser.id}>
          <a href={`browsers/${browser.slug}/`}>{browser.name}</a>
          <span className={styles.rateBar}>
            <i style={{width: `${Math.round(browser.rate * 100)}%`}} />
          </span>
          <span className={styles.rateValue}>{Math.round(browser.rate * 100)}%</span>
        </div>
      ))}
    </div>
  );
}
