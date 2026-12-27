import React from 'react';
import Link from '@docusaurus/Link';
import {basename, entryHref, formatDate, percent, stateInfo, statusFlags, versionLabel} from './format';

const INITIALS_CACHE = new Map();

function initials(name) {
  if (!name) return '?';
  if (INITIALS_CACHE.has(name)) return INITIALS_CACHE.get(name);
  const cleaned = name.replace(/[^A-Za-z0-9 .]/g, ' ').trim();
  const words = cleaned.split(/\s+/);
  const value =
    words.length > 1
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : cleaned.replace(/\./g, '').slice(0, 2).toUpperCase();
  INITIALS_CACHE.set(name, value);
  return value;
}

export function BrowserAvatar({browser, label}) {
  if (!browser) return null;
  return (
    <span className={`bcd-avatar bcd-avatar--${browser.id ?? 'unknown'}`} title={label || browser.name}>
      {initials(browser.name)}
    </span>
  );
}

export function StatusChip({state, label, count}) {
  const info = stateInfo(state);
  return (
    <span className={`bcd-chip bcd-chip--${info.tone}`} title={info.label}>
      {label ?? info.label}
      {count === undefined ? null : <span className="bcd-chip__count">{count}</span>}
    </span>
  );
}

export function FlagChips({flags}) {
  const values = statusFlags(flags);
  if (values.length === 0) return null;
  return (
    <>
      {values.map((flag) => (
        <span key={flag.id} className={`bcd-chip bcd-chip--${flag.tone} bcd-chip--sm`}>
          {flag.label}
        </span>
      ))}
    </>
  );
}

export function PathCrumbs({path, includeSelf = false}) {
  if (!path) return null;
  const parts = path.split('.');
  const crumbs = includeSelf ? parts : parts.slice(0, -1);
  if (crumbs.length === 0) return null;
  return (
    <nav className="bcd-crumbs" aria-label="Breadcrumb">
      <ol>
        {crumbs.map((segment, index) => {
          const target = parts.slice(0, index + 1).join('.');
          const isLast = index === parts.length - 1;
          return (
            <li key={target}>
              {isLast ? (
                <span aria-current="page">{segment}</span>
              ) : (
                <Link to={entryHref(target)}>{segment}</Link>
              )}
              {index < crumbs.length - 1 ? <span className="bcd-crumbs__sep">/</span> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function CoverageBar({full = 0, partial = 0, none = 0, unknown = 0, height}) {
  const total = full + partial + none + unknown;
  const segments = [
    ['yes', full],
    ['partial', partial],
    ['no', none],
    ['unknown', unknown],
  ];
  return (
    <div
      className="bcd-bar"
      style={height ? {'--bcd-bar-height': `${height}px`} : undefined}
      role="img"
      aria-label={`${full} fully supported, ${partial} partial, ${none} unsupported, ${unknown} unknown`}>
      {total === 0
        ? null
        : segments
            .filter(([, value]) => value > 0)
            .map(([tone, value]) => (
              <span
                key={tone}
                className={`bcd-bar__seg bcd-bar__seg--${tone}`}
                style={{width: `${percent(value, total)}%`}}
                title={`${value} (${percent(value, total)}%)`}
              />
            ))}
    </div>
  );
}

export function SupportDots({mask, browsers, label}) {
  const bits = decodeBits(mask);
  return (
    <span className="bcd-dots" role="img" aria-label={label || 'Browser support summary'}>
      {browsers.map((browser, index) => (
        <span
          key={browser.id}
          className={`bcd-dot bcd-dot--${['no', 'unknown', 'partial', 'yes'][bits[index] ?? 1]}`}
          title={`${browser.name}: ${
            ['not supported', 'unknown', 'partial support', 'supported'][bits[index] ?? 1]
          }`}
        />
      ))}
    </span>
  );
}

function decodeBits(encoded) {
  const mask = Number.parseInt(encoded || '0', 36);
  const result = [];
  for (let i = 0; i < 17; i += 1) {
    result.push(Math.floor(mask / 2 ** (i * 2)) % 4);
  }
  return result;
}

export function SupportCount({full, applicable}) {
  const percentValue = percent(full, applicable);
  return (
    <span className={`bcd-count ${percentValue === 100 ? 'bcd-count--full' : ''}`}>
      {full}/{applicable}
    </span>
  );
}

/** "Chrome 66 · 17 Apr 2018" style line used in timelines. */
export function SupportEvent({event, browser, showBrowser = true}) {
  if (!event) return null;
  const date = formatDate(event.date);
  return (
    <span className="bcd-event">
      {showBrowser && browser ? <strong>{browser.name}</strong> : null}
      {showBrowser && browser ? ' ' : null}
      <span className="bcd-event__version">{versionLabel(event.version)}</span>
      {date ? <span className="bcd-event__date"> · {date}</span> : null}
    </span>
  );
}

export function EntryLink({path, title, children}) {
  return <Link to={entryHref(path)}>{children ?? title ?? basename(path)}</Link>;
}
