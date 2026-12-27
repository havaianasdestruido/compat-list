const test = require('node:test');
const assert = require('node:assert/strict');
const {BROWSER_ORDER, computeCells} = require('./support');

const metadata = {
  chrome: {},
  chrome_android: {upstream: 'chrome'},
  edge: {upstream: 'chrome'},
  opera_android: {upstream: 'chrome_android'},
  safari: {},
  safari_ios: {upstream: 'safari'},
  webview_ios: {upstream: 'safari_ios'},
};

test('uses the first, current statement in a BCD support array', () => {
  const cells = computeCells({
    support: {
      safari: [
        {version_added: '12.1'},
        {version_added: '11.1', version_removed: '12.1', partial_implementation: true},
      ],
    },
  }, BROWSER_ORDER, metadata);
  assert.equal(cells.safari.status, 'yes');
  assert.equal(cells.safari.versionAdded, '12.1');
  assert.equal(cells.safari.statements.length, 2);
});

test('follows chained upstream mirrors', () => {
  const cells = computeCells({
    support: {
      chrome: {version_added: '126', version_removed: '152'},
      chrome_android: 'mirror',
      edge: 'mirror',
      opera_android: 'mirror',
      safari: {version_added: false},
      safari_ios: 'mirror',
      webview_ios: 'mirror',
    },
  }, BROWSER_ORDER, metadata);
  assert.equal(cells.edge.status, 'removed');
  assert.equal(cells.edge.versionAdded, '126');
  assert.equal(cells.opera_android.status, 'removed');
  assert.equal(cells.opera_android.mirrorOf, 'chrome_android');
  assert.equal(cells.webview_ios.status, 'no');
  assert.equal(cells.webview_ios.mirrorOf, 'safari_ios');
});

test('distinguishes flags, partial support, and unsupported entries', () => {
  const cells = computeCells({
    support: {
      chrome: {version_added: '100', flags: [{type: 'browser', name: 'feature'}]},
      firefox: {version_added: '100', partial_implementation: true},
      safari: {version_added: false},
    },
  }, BROWSER_ORDER, metadata);
  assert.equal(cells.chrome.status, 'flag');
  assert.equal(cells.firefox.status, 'partial');
  assert.equal(cells.safari.status, 'no');
});
