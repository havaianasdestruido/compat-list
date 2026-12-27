import React from 'react';
import {normalizeClientCell, statusLabel} from './constants';

export function StatusBadge({cell}) {
  const normalized = normalizeClientCell(cell);
  const status = normalized?.status || 'unknown';
  return <span className={`bcd-status bcd-status-${status}`}>{statusLabel(normalized)}</span>;
}

export function SupportBadges({support, browserIds}) {
  if (!support) return null;
  return (
    <div className="bcd-result-badges">
      {browserIds.map((id) => (
        <span key={id} className="bcd-muted">
          {id}: <StatusBadge cell={support[id]} />
        </span>
      ))}
    </div>
  );
}
