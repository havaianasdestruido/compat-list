import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import {useBcdMeta} from '../components/bcd/useMeta';
import {percent} from '../components/bcd/format';
import {BrowserAvatar, CoverageBar} from '../components/bcd/primitives';

export default function BrowsersPage() {
  const meta = useBcdMeta();

  return (
    <Layout
      title="Browsers"
      description="Browser profiles: release history, coverage per category and the features each engine supports.">
      <main className="container bcd-page">
        <h1>Browsers &amp; runtimes</h1>
        <p className="bcd-muted">
          {meta.counts.browsers} targets are tracked by browser-compat-data. Each profile lists the release history and
          how much of the platform that browser implements.
        </p>

        {meta.groups.map((group) => (
          <section className="bcd-section" key={group.id}>
            <h2>{group.label}</h2>
            <div className="bcd-grid bcd-grid--browsers">
              {group.browsers.map((browser) => {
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
                      {browser.full.toLocaleString('en-US')} fully supported · {browser.partial.toLocaleString('en-US')}{' '}
                      partial · {browser.none.toLocaleString('en-US')} missing
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}

        <section className="bcd-section bcd-prose">
          <h2>About these numbers</h2>
          <p>
            Coverage is computed per category, using only the browsers BCD tracks for that category — CSS entries for
            instance do not count the JavaScript runtimes. A feature behind a flag or a prefix is <em>not</em> counted as
            fully supported.
          </p>
          <p>
            Use the <Link to="/tools/browser-diff">browser diff</Link> to see exactly which features one browser ships
            that another does not, or the <Link to="/tools/support-lookup">“can I use this in…”</Link> tool to inspect a
            single version.
          </p>
        </section>
      </main>
    </Layout>
  );
}
