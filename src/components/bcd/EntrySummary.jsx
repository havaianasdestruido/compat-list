import React from 'react';
import {percent, plural} from './format';
import {CoverageBar, SupportEvent} from './primitives';

/**
 * "At a glance" card: how many browsers support this feature, and which one
 * shipped it first.
 */
export default function EntrySummary({vm, meta, timeline}) {
  const summary = vm.summary;
  if (!summary) return null;
  const tracked = summary.applicable;
  const supported = summary.full + summary.partial;
  const first = timeline?.[0] ?? null;
  const last = timeline?.[timeline.length - 1] ?? null;
  const coverage = percent(summary.full, tracked);

  return (
    <div className="bcd-summary">
      <div className="bcd-summary__figure">
        <span className="bcd-summary__value">
          {summary.full}
          <span className="bcd-summary__divider">/</span>
          {tracked}
        </span>
        <span className="bcd-summary__label">
          tracked browsers with <strong>full</strong> support
        </span>
      </div>

      <CoverageBar
        full={summary.full}
        partial={summary.partial}
        none={summary.none}
        unknown={summary.unknown}
        height={10}
      />

      <ul className="bcd-summary__legend">
        <li>
          <span className="bcd-legend bcd-legend--yes" /> {summary.full} full
        </li>
        <li>
          <span className="bcd-legend bcd-legend--partial" /> {summary.partial} partial / flagged / prefixed
        </li>
        <li>
          <span className="bcd-legend bcd-legend--no" /> {summary.none} not supported
        </li>
        <li>
          <span className="bcd-legend bcd-legend--unknown" /> {summary.unknown} unknown
        </li>
      </ul>

      <div className="bcd-summary__facts">
        <p>
          <strong>{coverage}%</strong> of tracked browsers ship this without caveats.
          {supported > summary.full ? ` ${plural(summary.partial, 'browser needs')} a prefix, a flag or is partial.` : ''}
        </p>
        <p>
          {first ? (
            <>
              First shipped in{' '}
              <SupportEvent event={first} browser={meta.browserById[first.browser]} />.{' '}
            </>
          ) : (
            'No browser is recorded as shipping it yet. '
          )}
          {last && last.browser !== first?.browser ? (
            <>
              Last to adopt:{' '}
              <SupportEvent event={last} browser={meta.browserById[last.browser]} />.
            </>
          ) : null}
        </p>
      </div>
    </div>
  );
}
