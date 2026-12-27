import React, {useMemo, useState} from 'react';
import Link from '@docusaurus/Link';
import {entryHref, percent, statusFlags} from './format';
import {FlagChips, SupportDots, SupportCount} from './primitives';

const MANY = 25;
const MAX_DOTS = 250;

export default function ChildrenTable({children, meta, title, description}) {
  const [filter, setFilter] = useState('');
  const many = children.length > MANY;
  const showDots = children.length <= MAX_DOTS;
  const visible = useMemo(() => {
    if (!filter.trim()) return children;
    const needle = filter.trim().toLowerCase();
    return children.filter((child) => child.path.toLowerCase().includes(needle));
  }, [children, filter]);

  return (
    <section className="bcd-section">
      <div className="bcd-section__head">
        <h2>{title ?? `Members (${children.length})`}</h2>
        {many ? (
          <input
            className="bcd-filter"
            type="search"
            placeholder={`Filter ${children.length} members…`}
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            aria-label="Filter members"
          />
        ) : null}
      </div>
      {description ? <p className="bcd-muted">{description}</p> : null}
      <div className="bcd-table-wrap">
        <table className="bcd-table bcd-table--children">
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col">State</th>
              {showDots ? <th scope="col">Browsers</th> : null}
              <th scope="col" className="bcd-num">
                Support
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((child) => (
              <tr key={child.path}>
                <th scope="row">
                  <Link to={entryHref(child.path)} className="bcd-mono">
                    {child.title}
                  </Link>
                  {child.kind === 'container' ? (
                    <span className="bcd-chip bcd-chip--neutral bcd-chip--sm">
                      group of {child.childCount}
                    </span>
                  ) : null}
                  {statusFlags(child.flags).length > 0 ? <FlagChips flags={child.flags} /> : null}
                </th>
                <td>
                  {child.kind === 'container'
                    ? '—'
                    : percent(child.full, child.applicable) === 100
                      ? <span className="bcd-chip bcd-chip--yes bcd-chip--sm">all browsers</span>
                      : null}
                </td>
                {showDots ? (
                  <td>
                    <SupportDots
                      mask={child.mask}
                      browsers={meta.browsers}
                      label={`${child.title} browser support`}
                    />
                  </td>
                ) : null}
                <td className="bcd-num">
                  {child.kind === 'container' ? (
                    <span className="bcd-muted">—</span>
                  ) : (
                    <SupportCount full={child.full} applicable={child.applicable} />
                  )}
                </td>
              </tr>
            ))}
            {visible.length === 0 ? (
              <tr>
                <td colSpan={showDots ? 4 : 3} className="bcd-muted">
                  No member matches “{filter}”.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
