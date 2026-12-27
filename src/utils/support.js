export const STATUS_LABELS = {
  supported: 'Supported',
  partial: 'Partial',
  not: 'Not supported',
  unknown: 'Unknown',
  flag: 'Behind a flag',
  preview: 'Preview',
  removed: 'Removed',
};

export function asStatements(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : [value];
}

export function statementStatus(statement) {
  if (!statement || statement.version_added === undefined || statement.version_added === null) return 'unknown';
  if (statement.version_added === false) return 'not';
  if (statement.version_removed) return 'removed';
  if (statement.partial_implementation) return 'partial';
  if (Array.isArray(statement.flags) && statement.flags.length) return 'flag';
  if (statement.version_added === 'preview') return 'preview';
  return 'supported';
}

export function chooseStatement(statements) {
  if (!statements.length) return null;
  const score = (statement) => {
    switch (statementStatus(statement)) {
      case 'supported': return 5;
      case 'flag': return 4;
      case 'partial': return 3;
      case 'preview': return 2;
      case 'removed': return 1;
      case 'not': return 0;
      default: return -1;
    }
  };
  return [...statements].sort((a, b) => score(b) - score(a))[0];
}

export function versionLabel(statement) {
  if (!statement || statement.version_added === undefined || statement.version_added === null) return 'Unknown';
  if (statement.version_added === false) return '—';
  if (statement.version_added === 'preview') return 'Preview';
  const version = String(statement.version_added);
  if (statement.version_removed) return `${version} → removed ${statement.version_removed}`;
  return version.startsWith('≤') || version.endsWith('+') ? version : `${version}+`;
}

export function flagLabel(flag) {
  if (typeof flag === 'string') return flag;
  if (flag && typeof flag === 'object') {
    return [flag.name, flag.type, flag.value_to_set].filter(Boolean).join(' · ') || JSON.stringify(flag);
  }
  return String(flag);
}

export function getSupport(feature, browserId) {
  const support = feature && feature.compat && feature.compat.support;
  const statements = support ? asStatements(support[browserId]) : [];
  const primary = chooseStatement(statements);
  return {
    statements,
    primary,
    status: primary ? statementStatus(primary) : 'unknown',
    version: primary ? versionLabel(primary) : '—',
    notes: statements.map((statement) => statement.notes).filter(Boolean),
  };
}

export function emptySummary() {
  return { supported: 0, partial: 0, not: 0, unknown: 0, flag: 0, preview: 0, removed: 0 };
}

export function summarizeFeature(feature, browserIds) {
  const summary = emptySummary();
  for (const browserId of browserIds) {
    const status = getSupport(feature, browserId).status;
    summary[status] = (summary[status] || 0) + 1;
  }
  return summary;
}

export function plainText(value) {
  if (!value) return '';
  const element = typeof document !== 'undefined' ? document.createElement('div') : null;
  if (element) {
    element.innerHTML = value;
    return (element.textContent || '').replace(/\s+/g, ' ').trim();
  }
  return String(value).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}
