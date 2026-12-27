export const BROWSER_ORDER = [
  'chrome', 'edge', 'firefox', 'ie', 'opera', 'safari',
  'chrome_android', 'firefox_android', 'opera_android', 'safari_ios',
  'samsunginternet_android', 'webview_android', 'webview_ios', 'oculus',
  'nodejs', 'deno', 'bun',
];

export const STATUS_LABELS = {
  yes: 'Supported',
  partial: 'Partial',
  flag: 'Behind a flag',
  no: 'Not supported',
  removed: 'Removed',
  unknown: 'Unknown',
  mirror: 'Mirrored',
};

export function normalizeClientCell(cell) {
  // Search tuples contain status/version; comparison tuples also contain
  // removal, partial, and mirror fields. Accept both compact representations.
  if (Array.isArray(cell)) {
    return {
      status: cell[0],
      versionAdded: cell[1],
      versionRemoved: cell[2],
      partial: cell[3],
      mirrored: cell[4],
      mirrorOf: cell[5],
    };
  }
  return cell;
}

export function statusLabel(cell) {
  const normalized = normalizeClientCell(cell);
  if (!normalized) return 'Unknown';
  if (normalized.status === 'yes' && normalized.versionAdded === 'preview') return 'Preview';
  return STATUS_LABELS[normalized.status] || normalized.status || 'Unknown';
}
