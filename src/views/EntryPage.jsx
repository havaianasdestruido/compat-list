import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import BrowserOnly from '@docusaurus/BrowserOnly';
import {isBrowserRuntime, useBcdData} from '../components/bcd/data';
import {useRouteId} from '../components/bcd/useRouteId';
import {getEntry} from '../../plugins/bcd-data/server-data';
import {useBcdMeta} from '../components/bcd/useMeta';
import {entryHref, percent} from '../components/bcd/format';
import {buildTimeline} from '../components/bcd/derive';
import {categoryBrowserIds} from '../components/bcd/useMeta';
import {FlagChips, PathCrumbs, SupportCount} from '../components/bcd/primitives';
import EntrySummary from '../components/bcd/EntrySummary';
import SupportMatrix, {SupportTimeline} from '../components/bcd/SupportMatrix';
import ChildrenTable from '../components/bcd/ChildrenTable';
import RawData, {Sources} from '../components/bcd/RawData';

function Placeholder({id}) {
  return (
    <main className="container bcd-page">
      <p className="bcd-muted">
        Loading <code>{id}</code>…
      </p>
    </main>
  );
}

function StatusRow({vm}) {
  const status = vm.status || {};
  return (
    <div className="bcd-badges">
      {status.standardTrack ? (
        <span className="bcd-chip bcd-chip--standard">Standard track</span>
      ) : status.standardTrack === false ? (
        <span className="bcd-chip bcd-chip--nonstandard">Non-standard</span>
      ) : null}
      {status.experimental ? <span className="bcd-chip bcd-chip--experimental">Experimental</span> : null}
      {status.deprecated ? <span className="bcd-chip bcd-chip--deprecated">Deprecated</span> : null}
      {vm.kind === 'container' ? <span className="bcd-chip bcd-chip--neutral">Identifier group</span> : null}
      {vm.tags?.length
        ? vm.tags.map((tag) => (
            <span key={tag} className="bcd-chip bcd-chip--tag">
              {tag}
            </span>
          ))
        : null}
    </div>
  );
}

function Related({vm, meta}) {
  const rows = [];
  if (vm.parent) {
    rows.push({
      label: 'Parent',
      value: (
        <Link to={entryHref(vm.parent)} className="bcd-mono">
          {vm.parent}
        </Link>
      ),
    });
  }
  const category = meta.categoryById[vm.category];
  if (category) {
    rows.push({
      label: 'Category',
      value: (
        <Link to={entryHref(category.id)}>
          {category.emoji} {category.label}
        </Link>
      ),
    });
  }
  rows.push({
    label: 'Tools',
    value: (
      <>
        <Link to={`/tools/compare?features=${encodeURIComponent(vm.path)}`}>Compare this feature</Link>
        {' · '}
        <Link to={`/tools/support-lookup?feature=${encodeURIComponent(vm.path)}`}>Check a browser version</Link>
      </>
    ),
  });
  return (
    <section className="bcd-section bcd-related">
      <h2>Related</h2>
      <dl>
        {rows.map((row) => (
          <React.Fragment key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </React.Fragment>
        ))}
      </dl>
    </section>
  );
}

function EntryView({vm}) {
  const meta = useBcdMeta();
  const category = meta.categoryById[vm.category];
  const summary = vm.summary;
  const applicableIds = categoryBrowserIds(meta, vm.category);
  const timeline = summary ? buildTimeline(vm, applicableIds) : [];
  const description =
    vm.kind === 'entry' && summary
      ? `${vm.title} browser compatibility: fully supported in ${summary.full} of ${summary.applicable} tracked browsers. Added in ${vm.path}.`
      : `${vm.path} — browser compatibility data for ${vm.children?.length ?? 0} members.`;

  return (
    <Layout title={`${vm.title} · ${category?.label ?? vm.category}`} description={description}>
      <main className="container bcd-page">
        <PathCrumbs path={vm.path} includeSelf />
        <header className="bcd-header">
          <h1 className="bcd-title">{vm.title}</h1>
          <p className="bcd-pathline bcd-mono">{vm.path}</p>
          <StatusRow vm={vm} />
          <Sources vm={vm} />
        </header>

        {vm.kind === 'entry' && summary ? (
          <>
            <EntrySummary vm={vm} meta={meta} timeline={timeline} />
            <section className="bcd-section">
              <div className="bcd-section__head">
                <h2>Browser support</h2>
                <span className="bcd-section__hint">
                  {summary.full}/{summary.applicable} fully supported · {percent(summary.full, summary.applicable)}%
                </span>
              </div>
              <SupportMatrix vm={vm} meta={meta} applicableIds={applicableIds} />
            </section>

            <section className="bcd-section">
              <h2>Release timeline</h2>
              <p className="bcd-muted">
                Browsers ordered by the first version that shipped this feature.
              </p>
              <SupportTimeline timeline={timeline} meta={meta} />
            </section>
          </>
        ) : null}

        {vm.children ? (
          <ChildrenTable
            children={vm.children}
            meta={meta}
            title={vm.kind === 'entry' ? `Sub-features (${vm.children.length})` : `Members (${vm.children.length})`}
            description={
              vm.kind === 'entry'
                ? 'Individual methods, properties, values and events that belong to this feature.'
                : category?.description
            }
          />
        ) : null}

        <Related vm={vm} meta={meta} />
        <RawData vm={vm} />
      </main>
    </Layout>
  );
}

export default function EntryPage() {
  const id = useRouteId('entry');
  const {data, error} = useBcdData('entry', id);
  const vm = data || (isBrowserRuntime() ? null : getEntry(id));

  if (!vm) {
    return (
      <Layout title={id} description={`Browser compatibility data for ${id}`}>
        <BrowserOnly fallback={<Placeholder id={id} />}>
          {() => (
            <div className="container bcd-page">
              <p className="bcd-muted">{error || `Loading ${id}…`}</p>
              <p>
                <Link to="/search">Search all features</Link>
              </p>
            </div>
          )}
        </BrowserOnly>
      </Layout>
    );
  }

  return <EntryView vm={vm} />;
}
