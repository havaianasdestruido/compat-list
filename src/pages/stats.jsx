import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import {useBcdMeta} from '../components/bcd/useMeta';
import {percent} from '../components/bcd/format';
import {BrowserAvatar, CoverageBar} from '../components/bcd/primitives';

function Card({label, value, hint}) {
  return (
    <div className="bcd-stat">
      <span className="bcd-stat__value">{typeof value === 'number' ? value.toLocaleString('en-US') : value}</span>
      <span className="bcd-stat__label">{label}</span>
      {hint ? <span className="bcd-stat__hint">{hint}</span> : null}
    </div>
  );
}

export default function StatsPage() {
  const meta = useBcdMeta();
  const counts = meta.counts;
  const totalEntries = counts.entries || 1;

  return (
    <Layout
      title="Dataset statistics"
      description="How much compatibility data is in this snapshot: entries per category, browser coverage, experimental and deprecated features.">
      <main className="container bcd-page">
        <h1>Dataset statistics</h1>
        <p className="bcd-muted">
          Snapshot of <code>@mdn/browser-compat-data</code>
          {meta.meta.bcdVersion ? ` v${meta.meta.bcdVersion}` : ''}
          {meta.meta.bcdTimestamp ? ` published ${meta.meta.bcdTimestamp.slice(0, 10)}` : ''}. Regenerated on every
          build from the npm package.
        </p>

        <div className="bcd-statgrid">
          <Card label="feature pages" value={counts.entries} hint={`${counts.nodes} identifiers in total`} />
          <Card label="categories" value={counts.categories} />
          <Card label="browsers & runtimes" value={counts.browsers} />
          <Card label="releases tracked" value={counts.releases} />
          <Card label="experimental" value={counts.experimental} hint={`${percent(counts.experimental, totalEntries)}% of entries`} />
          <Card label="deprecated" value={counts.deprecated} hint={`${percent(counts.deprecated, totalEntries)}%`} />
          <Card label="non-standard" value={counts.nonStandard} hint={`${percent(counts.nonStandard, totalEntries)}%`} />
          <Card label="support cells" value={counts.supportCells} hint="feature × browser pairs" />
        </div>

        <section className="bcd-section">
          <h2>Entries per category</h2>
          <div className="bcd-table-wrap">
            <table className="bcd-table">
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col" className="bcd-num">
                    Features
                  </th>
                  <th scope="col" className="bcd-num">
                    Experimental
                  </th>
                  <th scope="col" className="bcd-num">
                    Deprecated
                  </th>
                  <th scope="col" className="bcd-num">
                    Non-standard
                  </th>
                  <th scope="col">Browsers tracked</th>
                </tr>
              </thead>
              <tbody>
                {meta.categories.map((category) => (
                  <tr key={category.id}>
                    <th scope="row">
                      <Link to={`/compat/${category.id}`}>
                        {category.emoji} {category.label}
                      </Link>
                    </th>
                    <td className="bcd-num">{(category.entries ?? 0).toLocaleString('en-US')}</td>
                    <td className="bcd-num">{category.experimental || '—'}</td>
                    <td className="bcd-num">{category.deprecated || '—'}</td>
                    <td className="bcd-num">{category.nonStandard || '—'}</td>
                    <td className="bcd-muted">{category.browsers?.length ?? 0} of {counts.browsers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bcd-section">
          <h2>Coverage per browser</h2>
          <p className="bcd-muted">
            “Fully supported” counts entries where the current implementation needs no prefix, no flag and is not
            partial. Browsers only count entries of categories they are tracked in.
          </p>
          <div className="bcd-table-wrap">
            <table className="bcd-table">
              <thead>
                <tr>
                  <th scope="col">Browser</th>
                  <th scope="col">Coverage</th>
                  <th scope="col" className="bcd-num">
                    Full
                  </th>
                  <th scope="col" className="bcd-num">
                    Partial
                  </th>
                  <th scope="col" className="bcd-num">
                    None
                  </th>
                  <th scope="col" className="bcd-num">
                    Flagged
                  </th>
                </tr>
              </thead>
              <tbody>
                {meta.browsers.map((browser) => {
                  const total = browser.full + browser.partial + browser.none + browser.unknown;
                  return (
                    <tr key={browser.id}>
                      <th scope="row">
                        <BrowserAvatar browser={browser} />
                        <Link to={`/browsers/${browser.id}`}>{browser.name}</Link>
                      </th>
                      <td>
                        <CoverageBar
                          full={browser.full}
                          partial={browser.partial}
                          none={browser.none}
                          unknown={browser.unknown}
                        />
                        <span className="bcd-muted bcd-small">{percent(browser.full, total || 1)}% fully supported</span>
                      </td>
                      <td className="bcd-num">{browser.full.toLocaleString('en-US')}</td>
                      <td className="bcd-num">{browser.partial.toLocaleString('en-US')}</td>
                      <td className="bcd-num">{browser.none.toLocaleString('en-US')}</td>
                      <td className="bcd-num">{browser.flagged.toLocaleString('en-US')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bcd-section bcd-prose">
          <h2>Method</h2>
          <ul>
            <li>
              An entry is a node of the data set with compatibility data — one page each, plus {counts.containers}{' '}
              identifier groups that only contain other entries.
            </li>
            <li>
              A statement with <code>version_added: false</code> counts as unsupported, <code>null</code> as unknown, a
              statement with <code>flags</code>, <code>prefix</code> or <code>partial_implementation</code> as partial.
            </li>
            <li>
              When several version ranges exist, the range that is still open (no <code>version_removed</code>) decides
              the current state; fully removed features count as unsupported.
            </li>
            <li>Browsers are only considered for categories where BCD tracks them for at least 5% of the entries.</li>
          </ul>
        </section>
      </main>
    </Layout>
  );
}
