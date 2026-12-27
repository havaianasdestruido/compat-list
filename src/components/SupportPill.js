import React from 'react';
import { STATUS_LABELS } from '../utils/support';

export default function SupportPill({ status = 'unknown', label, className = '' }) {
  return <span className={`support-pill support-${status} ${className}`}>{label || STATUS_LABELS[status] || STATUS_LABELS.unknown}</span>;
}
