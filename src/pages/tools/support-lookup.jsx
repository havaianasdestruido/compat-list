import React, {useEffect, useMemo, useState} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import {useApiJson} from '../../components/bcd/data';
import {useBcdMeta} from '../../components/bcd/useMeta';
import {useQueryParams} from '../../components/bcd/useQuery';
import {categoryOf, compareVersions, entryHref} from '../../components/bcd/format';
import {BrowserAvatar} from '../../components/bcd/primitives';

const LIST_LIMIT = 300;

const MODES = [
  {id: 'supported', label: 'Supported'},
  {id: 'missing', label: 'Missing'},
  {id: 'partial', label: 'Partial / prefixed / flagged'},
];

export default function SupportLookupPage() {
  const meta = useBcdMeta();
  const params = useQueryParams();
  const [browserId, setBrowserId] = useState('chrome');
  const [version, setVersion] = useState('');
  const [mode, setMode] = useState('supported');
  const [category, setCategory] = useState('');

  useEffect(() => {
    const browserParam = params.get('browser');
    if (browserParam && meta.browserById[browserParam]) setBrowserId(browserParam);
    const versionParam = params.get('version');
    if (versionParam) setVersion(versionParam);
  }, [meta.browserById, params]);

  const {data: paths, error: pathsError} = useApiJson('api/paths.json');
  const {data: slice, error: sliceError} = useApiJson(`api/browser-features/${browserId}.json`);

  const releases = slice?.releases ?? [];
  const currentRelease = releases.find(([, , status]) => status === 'current');
  const effectiveVersion = version || currentRelease?.[0] || releases[releases.length - 1]?.[0] || '';

  const rows = useMemo(() => {
    if (!slice || !paths || !effectiveVersion) return [];
    const result = [];
    for (const [pathIndex, added, bits, flagBits] of slice.features) {
      const path = paths[pathIndex];
      if (!path) continue;
      const inVersion = bits >= 2 && (!added || compareVersions(added, effectiveVersion) <= 0);
      if (mode === 'supported' && !(inVersion && bits === 3)) continue;
      if (mode === 'partial' && !(inVersion && (bits === 2 || flagBits > 0))) continue;
      if (mode === 'missing' && inVersion) continue;
      if (category && categoryOf(path) !== category) continue;
      result.push({path, added, bits, flagBits, inVersion});
      if (result.length > 4000) break;
    }
    return result;
  }, [category, effectiveVersion, mode, paths, slice]);

  const byCategory = useMemo(() => {
    const counts = {};
    for (const row of rows) {
      const id = categoryOf(row.path);
      counts[id] = (counts[id] || 0) + 1;
    }
    return counts;
  }, [rows]);

  const browser = meta.browserById[browserId];
  const error = pathsError || sliceError;

  return (
    <Layout
      title="Can I use this in…"
      description="List everything a given browser version supports, or everything it is missing.">
      <main className="container container--wide bcd-page">
        <h1>Can I use this in…</h1>
        <p className="bcd-muted">
          Pick a browser and a version to see which parts of the platform it ships. The comparison is version aware: a
          feature counts only if the version that introduced it is at most the version you selected.
        </p>

        <div className="bcd-toolbar bcd-toolbar--wrap">
          <label className="bcd-field">
            <span>Browser</span>
            <select value={browserId} onChange={(event) => setBrowserId(event.target.value)}>
              {meta.groups.map((group) => (
                <optgroup key={group.id} label={group.label}>
                  {group.browsers.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <label className="bcd-field">
            <span>Version</span>
            <input
              type="text"
              list={`releases-${browserId}`}
              value={version}
              placeholder={currentRelease?.[0] ?? 'e.g. 120'}
              onChange={(event) => setVersion(event.target.value)}
            />
            <datalist id={`releases-${browserId}`}>
              {releases.map(([release]) => (
                <option key={release} value={release} />
              ))}
            </datalist>
          </label>

          <label className="bcd-field">
            <span>Show</span>
            <select value={mode} onChange={(event) => setMode(event.target.value)}>
              {MODES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="bcd-field">
            <span>Category</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {meta.categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error ? (
          <p className="bcd-muted">
            The lookup data is generated by <code>npm run build</code> and is not available in the dev server.
          </p>
        ) : null}

        {browser ? (
          <p className="bcd-lead">
            <BrowserAvatar browser={browser} /> <strong>{browser.name}</strong> · version{' '}
            <code>{effectiveVersion || '—'}</code> · {rows.length.toLocaleString('en-US')} matching features
          </p>
        ) : null}

        {Object.keys(byCategory).length > 0 ? (
          <ul className="bcd-tags">
            {Object.entries(byCategory)
              .sort((a, b) => b[1] - a[1])
              .map(([id, count]) => (
                <li key={id}>
                  <button type="button" className="bcd-facet" onClick={() => setCategory(id)}>
                    {meta.categoryById[id]?.emoji} {meta.categoryById[id]?.label ?? id}: {count.toLocaleString('en-US')}
                  </button>
                </li>
              ))}
          </ul>
        ) : null}

        {rows.length > 0 ? (
          <div className="bcd-table-wrap">
            <table className="bcd-table">
              <thead>
                <tr>
                  <th scope="col">Feature</th>
                  <th scope="col">State</th>
                  <th scope="col">Since</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, LIST_LIMIT).map((row) => (
                  <tr key={row.path}>
                    <th scope="row">
                      <Link to={entryHref(row.path)} className="bcd-mono">
                        {row.path}
                      </Link>
                    </th>
                    <td>
                      <span
                        className={`bcd-chip bcd-chip--${
                          row.bits === 3 ? 'yes' : row.bits === 2 ? 'partial' : 'no'
                        } bcd-chip--sm`}>
                        {row.bits === 3 ? 'full' : row.bits === 2 ? 'partial' : 'missing'}
                      </span>
                      {row.flagBits > 0 ? <span className="bcd-chip bcd-chip--flagged bcd-chip--sm">flag/prefix</span> : null}
                    </td>
                    <td className="bcd-mono">{row.added ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {rows.length > LIST_LIMIT ? (
          <p className="bcd-muted">
            Showing the first {LIST_LIMIT} of {rows.length.toLocaleString('en-US')} matches — narrow it down with the
            category filter.
          </p>
        ) : null}
        {!error && rows.length === 0 ? <p className="bcd-muted">Nothing matches this selection.</p> : null}
      </main>
    </Layout>
  );
}
