import React, {useMemo, useState} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import BrowserOnly from '@docusaurus/BrowserOnly';
import {isBrowserRuntime, useBcdData} from '../components/bcd/data';
import {useRouteId} from '../components/bcd/useRouteId';
import {getBrowser} from '../../plugins/bcd-data/server-data';
import {useBcdMeta} from '../components/bcd/useMeta';
import {formatDate, percent, plural} from '../components/bcd/format';
import {BrowserAvatar, CoverageBar} from '../components/bcd/primitives';

function Stat({label, value, hint, tone}) {
  return (
    <div className={`bcd-stat ${tone ? `bcd-stat--${tone}` : ''}`}>
      <span className="bcd-stat__value">{value}</span>
      <span className="bcd-stat__label">{label}</span>
      {hint ? <span className="bcd-stat__hint">{hint}</span> : null}
    </div>
  );
}

function ReleasesTable({releases}) {
  const [filter, setFilter] = useState('');
  const visible = useMemo(() => {
    const value = filter.trim().toLowerCase();
    if (!value) return releases;
    return releases.filter(
      (release) =>
        release.version.toLowerCase().includes(value) ||
        (release.date ?? '').includes(value) ||
        (release.status ?? '').toLowerCase().includes(value),
    );
  }, [filter, releases]);

  return (
    <section className="bcd-section">
      <div className="bcd-section__head">
        <h2>Releases ({releases.length})</h2>
        <input
          className="bcd-filter"
          type="search"
          value={filter}
          placeholder="Filter by version, date or status…"
          onChange={(event) => setFilter(event.target.value)}
          aria-label="Filter releases"
        />
      </div>
      <div className="bcd-table-wrap">
        <table className="bcd-table">
          <thead>
            <tr>
              <th scope="col">Version</th>
              <th scope="col">Release date</th>
              <th scope="col">Status</th>
              <th scope="col">Engine</th>
            </tr>
          </thead>
          <tbody>
            {visible.slice().reverse().map((release) => (
              <tr key={release.version}>
                <th scope="row" className="bcd-mono">
                  {release.releaseNotes ? (
                    <a href={release.releaseNotes} target="_blank" rel="noreferrer">
                      {release.version}
                    </a>
                  ) : (
                    release.version
                  )}
                </th>
                <td>{release.date ? formatDate(release.date) : <span className="bcd-muted">—</span>}</td>
                <td>
                  <span className={`bcd-chip bcd-chip--${release.status === 'current' ? 'yes' : 'neutral'} bcd-chip--sm`}>
                    {release.status ?? 'unknown'}
                  </span>
                </td>
                <td className="bcd-muted">
                  {release.engine ?? '—'}
                  {release.engineVersion ? ` ${release.engineVersion}` : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function BrowserView({vm}) {
  const meta = useBcdMeta();
  const totals = vm.totals;
  const tracked = vm.coverage.filter((row) => row.tracked);
  const categoryFull = tracked.reduce((sum, row) => sum + row.full, 0);
  const categoryTotal = tracked.reduce((sum, row) => sum + row.full + row.partial + row.none + row.unknown, 0);

  return (
    <Layout
      title={`${vm.name} browser support`}
      description={`Browser compatibility coverage for ${vm.name}: ${totals.full} features fully supported.`}>
      <main className="container bcd-page">
        <header className="bcd-header bcd-header--browser">
          <div className="bcd-header__title">
            <BrowserAvatar browser={{name: vm.name, color: vm.color}} />
            <div>
              <h1 className="bcd-title">{vm.name}</h1>
              <p className="bcd-muted">
                {vm.engine ? `${vm.engine} engine · ` : ''}
                {vm.currentRelease
                  ? `current stable ${vm.currentRelease.version}${
                      vm.currentRelease.date ? ` (${formatDate(vm.currentRelease.date)})` : ''
                    }`
                  : 'no current stable release'}
                {vm.previewRelease ? ` · preview ${vm.previewRelease.version}` : ''}
                {vm.firstRelease ? ` · first release ${vm.firstRelease.version}` : ''}
              </p>
            </div>
          </div>
          <div className="bcd-links">
            <Link to={`/tools/support-lookup?browser=${vm.id}`}>What can I use?</Link>
            <Link to={`/tools/browser-diff?browser=${vm.id}`}>Compare with another browser</Link>
            <Link to="/browsers">All browsers</Link>
          </div>
        </header>

        <div className="bcd-statgrid">
          <Stat label="fully supported" value={totals.full} hint={`of ${totals.total} tracked features`} tone="yes" />
          <Stat label="partial / prefixed" value={totals.partial} hint={`${totals.prefixed} need a prefix`} tone="partial" />
          <Stat label="behind a flag" value={totals.flagged} tone="flagged" />
          <Stat label="not supported" value={totals.none} tone="no" />
          <Stat label="unknown / untracked" value={totals.unknown} />
          <Stat label="releases recorded" value={totals.releases} hint={`${totals.retiredReleases} retired`} />
        </div>

        <section className="bcd-section">
          <h2>Overall coverage</h2>
          <CoverageBar full={totals.full} partial={totals.partial} none={totals.none} unknown={totals.unknown} height={12} />
          <p className="bcd-muted">
            {percent(categoryFull, categoryTotal || 1)}% of the features tracked for {vm.name} are fully supported
            without a prefix, a flag or a partial implementation.
          </p>
        </section>

        <section className="bcd-section">
          <h2>Coverage by category</h2>
          <div className="bcd-table-wrap">
            <table className="bcd-table">
              <thead>
                <tr>
                  <th scope="col">Category</th>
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
                </tr>
              </thead>
              <tbody>
                {vm.coverage.map((row) => {
                  const rowTotal = row.full + row.partial + row.none + row.unknown;
                  return (
                    <tr key={row.category}>
                      <th scope="row">
                        <Link to={`/compat/${row.category}`}>
                          {row.emoji} {row.label}
                        </Link>
                        {row.tracked ? null : <span className="bcd-chip bcd-chip--neutral bcd-chip--sm">not tracked</span>}
                      </th>
                      <td>
                        {rowTotal === 0 ? (
                          <span className="bcd-muted">—</span>
                        ) : (
                          <CoverageBar full={row.full} partial={row.partial} none={row.none} unknown={row.unknown} />
                        )}
                      </td>
                      <td className="bcd-num">{row.full || '—'}</td>
                      <td className="bcd-num">{row.partial || '—'}</td>
                      <td className="bcd-num">{row.none || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bcd-section bcd-related">
          <h2>Browser details</h2>
          <dl>
            <dt>Group</dt>
            <dd>{meta.groups.find((group) => group.id === vm.group)?.label ?? vm.group}</dd>
            <dt>Engine</dt>
            <dd>{vm.engine ?? 'unknown'}</dd>
            <dt>Accepts flags</dt>
            <dd>{vm.acceptsFlags ? `yes${vm.prefUrl ? ` (${vm.prefUrl})` : ''}` : 'no'}</dd>
            <dt>Accepts WebExtensions</dt>
            <dd>{vm.acceptsWebExtensions ? 'yes' : 'no'}</dd>
            <dt>Preview channel</dt>
            <dd>{vm.previewName ?? '—'}</dd>
            <dt>Feature pages</dt>
            <dd>{plural(totals.full, 'feature')} fully supported across {plural(vm.coverage.length, 'category', 'categories')}</dd>
          </dl>
        </section>

        <ReleasesTable releases={vm.releases} />
      </main>
    </Layout>
  );
}

export default function BrowserPage() {
  const id = useRouteId('browser');
  const {data, error} = useBcdData('browser', id);
  const vm = data || (isBrowserRuntime() ? null : getBrowser(id));
  if (!vm) {
    return (
      <Layout title={`${id} browser support`}>
        <BrowserOnly fallback={<main className="container bcd-page">Loading…</main>}>
          {() => (
            <main className="container bcd-page">
              <p className="bcd-muted">{error || `Loading ${id}…`}</p>
              <p>
                <Link to="/browsers">All browsers</Link>
              </p>
            </main>
          )}
        </BrowserOnly>
      </Layout>
    );
  }
  return <BrowserView vm={vm} />;
}
