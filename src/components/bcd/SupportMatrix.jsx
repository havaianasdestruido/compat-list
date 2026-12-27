import React from 'react';
import {formatDate, stateInfo, versionLabel} from './format';
import {BrowserAvatar, StatusChip, SupportEvent} from './primitives';

function versionText(statement, key) {
  const value = statement?.[key];
  if (value === undefined || value === null || value === false) return null;
  return versionLabel(value);
}

function NotesCell({statements, current}) {
  if (!statements || statements.length === 0) {
    return <span className="bcd-muted">—</span>;
  }
  const details = [];
  if (current?.pi) details.push('Partial implementation');
  if (current?.px) details.push(`Prefixed: ${current.px}`);
  if (current?.an) details.push(`Alternative name: ${current.an}`);
  if (current?.r) details.push(`Removed in ${current.r}`);

  const hasContent = Boolean(current?.fl?.length || details.length || current?.n || statements.length > 1);
  if (!hasContent) return null;

  return (
    <div className="bcd-notes">
      {current?.fl?.length ? (
        <ul className="bcd-flags">
          {current.fl.map((flag, index) => (
            <li key={`${flag.name}-${index}`}>
              <span className="bcd-chip bcd-chip--flagged bcd-chip--sm">flag</span>{' '}
              {flag.name ? <code>{flag.name}</code> : null}
              {flag.type ? <span className="bcd-muted"> ({flag.type})</span> : null}
              {flag.value !== undefined ? <span className="bcd-muted"> = {String(flag.value)}</span> : null}
              {flag.notes ? <span className="bcd-note-text" dangerouslySetInnerHTML={{__html: flag.notes}} /> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {details.length > 0 ? <div className="bcd-detail-list">{details.join(' · ')}</div> : null}
      {current?.n ? <div className="bcd-note-text" dangerouslySetInnerHTML={{__html: current.n}} /> : null}
      {statements.length > 1 ? (
        <details className="bcd-history">
          <summary>{statements.length} support ranges</summary>
          <ul>
            {statements.map((statement, index) => (
              <li key={index}>
                <code>{versionText(statement, 'a') ?? '—'}</code>
                {statement.r ? (
                  <>
                    {' → '}
                    <code>{versionLabel(statement.r)}</code>
                  </>
                ) : null}
                <span className="bcd-muted"> · {stateInfo(statement.s).label}</span>
                {statement.n ? (
                  <div className="bcd-note-text" dangerouslySetInnerHTML={{__html: statement.n}} />
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function SupportRow({browser, statements, applicable}) {
  const current = statements?.find((statement) => statement.c) || statements?.[statements.length - 1] || null;
  const state = applicable ? current?.s ?? 'unknown' : 'na';
  const info = stateInfo(state);
  const added = applicable && state !== 'no' && state !== 'unknown' ? versionText(current, 'a') : null;
  const addedDate = current?.ad ?? null;
  const removed = versionText(current, 'r');
  const removedDate = current?.rd ?? null;

  return (
    <tr>
      <th scope="row" className="bcd-row__browser">
        <BrowserAvatar browser={browser} />
        <span className="bcd-row__name">{browser.name}</span>
      </th>
      <td>
        <StatusChip state={state} label={info.short} />
      </td>
      <td className="bcd-version">
        {added === null ? (
          <span className="bcd-muted">—</span>
        ) : (
          <>
            <code>{added}</code>
            {addedDate ? <span className="bcd-date">{formatDate(addedDate)}</span> : null}
          </>
        )}
      </td>
      <td className="bcd-version">
        {removed === null ? (
          <span className="bcd-muted">—</span>
        ) : (
          <>
            <code>{removed}</code>
            {removedDate ? <span className="bcd-date">{formatDate(removedDate)}</span> : null}
          </>
        )}
      </td>
      <td className="bcd-notes-cell">
        {applicable ? (
          <NotesCell statements={statements} current={current} />
        ) : (
          <span className="bcd-muted">Not tracked for this feature type</span>
        )}
      </td>
    </tr>
  );
}

export default function SupportMatrix({vm, meta, applicableIds}) {
  const applicable = new Set(applicableIds);
  return (
    <div className="bcd-table-wrap">
      <table className="bcd-table bcd-table--support">
        <caption className="bcd-sr-only">Browser support for {vm.path}</caption>
        <thead>
          <tr>
            <th scope="col">Browser</th>
            <th scope="col">Status</th>
            <th scope="col">Added</th>
            <th scope="col">Removed</th>
            <th scope="col">Details</th>
          </tr>
        </thead>
        <tbody>
          {meta.groups.map((group) => (
            <React.Fragment key={group.id}>
              <tr className="bcd-table__group">
                <th scope="colgroup" colSpan={5}>
                  {group.label}
                </th>
              </tr>
              {group.browsers.map((browser) => (
                <SupportRow
                  key={browser.id}
                  browser={browser}
                  statements={vm.support?.[browser.id]}
                  applicable={applicable.has(browser.id)}
                />
              ))}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SupportTimeline({timeline, meta}) {
  if (!timeline || timeline.length === 0) {
    return <p className="bcd-muted">No browser reports support for this feature.</p>;
  }
  return (
    <p className="bcd-timeline">
      {timeline.map((event) => (
        <span key={event.browser} className={`bcd-event bcd-event--${stateInfo(event.state).tone}`}>
          {meta.browserById[event.browser]?.name ?? event.browser}{' '}
          <code>{versionLabel(event.version)}</code>
          {event.date ? <span className="bcd-muted"> {formatDate(event.date)}</span> : null}
        </span>
      ))}
    </p>
  );
}
