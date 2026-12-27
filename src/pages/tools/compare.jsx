import React, {useEffect, useMemo, useState} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {FeaturePicker} from '../../components/bcd/SearchBox';
import {useBcdMeta, categoryBrowserIds} from '../../components/bcd/useMeta';
import {useQueryParams} from '../../components/bcd/useQuery';
import {entryHref, formatDate, stateInfo, versionLabel} from '../../components/bcd/format';
import {BrowserAvatar} from '../../components/bcd/primitives';

const MAX_FEATURES = 8;

function useEntries(paths) {
  const baseUrl = useBaseUrl('/');
  const [entries, setEntries] = useState({});
  const key = paths.join(',');

  useEffect(() => {
    let cancelled = false;
    const missing = key ? key.split(',').filter((path) => path && !entries[path]) : [];
    if (missing.length === 0) return undefined;
    Promise.all(
      missing.map((path) =>
        fetch(`${baseUrl}api/entry/${encodeURI(path)}.json`)
          .then((response) => (response.ok ? response.json() : null))
          .catch(() => null),
      ),
    ).then((results) => {
      if (cancelled) return;
      setEntries((previous) => {
        const next = {...previous};
        results.forEach((result) => {
          if (result) next[result.path] = result;
        });
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [baseUrl, entries, key]);

  return entries;
}

function stateFor(entry, browserId) {
  const statements = entry.support?.[browserId];
  if (!statements || statements.length === 0) return null;
  return statements.find((statement) => statement.current) || statements[statements.length - 1];
}

export default function ComparePage() {
  const meta = useBcdMeta();
  const params = useQueryParams();
  const [features, setFeatures] = useState([]);

  useEffect(() => {
    const raw = params.get('features');
    if (!raw) return;
    setFeatures(raw.split(',').map((value) => value.trim()).filter(Boolean).slice(0, MAX_FEATURES));
  }, [params]);

  const entries = useEntries(features);

  const columns = useMemo(
    () =>
      features.map((path) => ({
        path,
        entry: entries[path] || null,
      })),
    [entries, features],
  );

  const addFeature = (path) => {
    setFeatures((current) => (current.includes(path) || current.length >= MAX_FEATURES ? current : [...current, path]));
  };

  return (
    <Layout
      title="Compare features"
      description="Compare the browser support of several MDN browser-compat-data entries side by side.">
      <main className="container container--wide bcd-page">
        <h1>Feature comparison</h1>
        <p className="bcd-muted">
          Add up to {MAX_FEATURES} features. Each column is one BCD entry, each row one browser. Cells show the current
          support state plus the version that introduced it.
        </p>

        <div className="bcd-toolbar">
          <FeaturePicker onPick={addFeature} placeholder="Add a feature to the comparison…" />
          {features.length > 0 ? (
            <button type="button" className="bcd-button" onClick={() => setFeatures([])}>
              Clear all
            </button>
          ) : null}
        </div>

        {features.length === 0 ? (
          <div className="bcd-prose">
            <h2>How it works</h2>
            <p>
              Start typing a feature name — for example <code>color-mix</code>, <code>dialog</code> or{' '}
              <code>Array.at</code> — and pick it from the suggestions. You can also deep link a comparison:
            </p>
            <pre className="bcd-raw__pre">
              <code>/tools/compare?features=api.fetch,css.properties.display,javascript.builtins.Array.at</code>
            </pre>
          </div>
        ) : (
          <>
            <ul className="bcd-selected">
              {features.map((path) => (
                <li key={path}>
                  <Link to={entryHref(path)} className="bcd-mono">
                    {path}
                  </Link>
                  <button
                    type="button"
                    className="bcd-selected__remove"
                    aria-label={`Remove ${path}`}
                    onClick={() => setFeatures((current) => current.filter((value) => value !== path))}>
                    ×
                  </button>
                </li>
              ))}
            </ul>

            <div className="bcd-table-wrap">
              <table className="bcd-table bcd-table--compare">
                <thead>
                  <tr>
                    <th scope="col">Browser</th>
                    {columns.map(({path, entry}) => (
                      <th scope="col" key={path}>
                        <Link to={entryHref(path)} className="bcd-mono">
                          {entry?.title ?? path.split('.').pop()}
                        </Link>
                        <span className="bcd-muted bcd-small bcd-block">{path.split('.').slice(0, -1).join('.')}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {meta.groups.map((group) => (
                    <React.Fragment key={group.id}>
                      <tr className="bcd-table__group">
                        <th scope="colgroup" colSpan={columns.length + 1}>
                          {group.label}
                        </th>
                      </tr>
                      {group.browsers.map((browser) => (
                        <tr key={browser.id}>
                          <th scope="row" className="bcd-row__browser">
                            <BrowserAvatar browser={browser} />
                            <span className="bcd-row__name">{browser.name}</span>
                          </th>
                          {columns.map(({path, entry}) => {
                            if (!entry) {
                              return (
                                <td key={path} className="bcd-muted">
                                  loading…
                                </td>
                              );
                            }
                            const applicable = categoryBrowserIds(meta, entry.category).includes(browser.id);
                            if (!applicable) {
                              return (
                                <td key={path} className="bcd-muted">
                                  n/a
                                </td>
                              );
                            }
                            const statement = stateFor(entry, browser.id);
                            const state = statement?.state ?? 'unknown';
                            const info = stateInfo(state);
                            return (
                              <td key={path} className={`bcd-cell bcd-cell--${info.tone}`}>
                                <span className={`bcd-chip bcd-chip--${info.tone} bcd-chip--sm`}>{info.short}</span>
                                {statement?.added !== null && statement?.added !== undefined && statement.state !== 'no' ? (
                                  <span className="bcd-cell__version">
                                    <code>{versionLabel(statement.added)}</code>
                                    {statement.addedDate ? (
                                      <span className="bcd-date">{formatDate(statement.addedDate)}</span>
                                    ) : null}
                                  </span>
                                ) : null}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            <section className="bcd-section">
              <h2>Details</h2>
              <ul className="bcd-compare-details">
                {columns.map(({path, entry}) => (
                  <li key={path}>
                    <Link to={entryHref(path)} className="bcd-mono">
                      {path}
                    </Link>
                    {entry?.summary ? (
                      <span className="bcd-muted">
                        {' '}
                        — {entry.summary.full}/{entry.summary.applicable} tracked browsers fully supported
                        {entry.status?.deprecated ? ', deprecated' : ''}
                        {entry.status?.experimental ? ', experimental' : ''}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </main>
    </Layout>
  );
}
