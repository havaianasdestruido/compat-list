const test = require('node:test');
const assert = require('node:assert/strict');
const {getMatchingBrowserVersion, resolveSupport} = require('./mirror');

const release = (version) => ({engine: 'Blink', engine_version: version});
const browsers = {
  chrome: {
    name: 'Chrome', type: 'desktop',
    releases: {'79': release('79'), '92': release('92'), '126': release('126')},
  },
  edge: {
    name: 'Edge', type: 'desktop', upstream: 'chrome', accepts_flags: true,
    releases: {'79': release('79'), '92': release('92'), '126': release('126')},
  },
  chrome_android: {
    name: 'Chrome Android', type: 'mobile', upstream: 'chrome', accepts_flags: true,
    releases: {'79': release('79'), '92': release('92'), '126': release('126')},
  },
  opera_android: {
    name: 'Opera Android', type: 'mobile', upstream: 'chrome_android', accepts_flags: true,
    releases: {'79': release('79'), '92': release('92'), '126': release('126')},
  },
  safari: {
    name: 'Safari', type: 'desktop',
    releases: {'12.1': {engine: 'WebKit', engine_version: '605'}},
  },
  safari_ios: {
    name: 'Safari on iOS', type: 'mobile', upstream: 'safari',
    releases: {'12.2': {engine: 'WebKit', engine_version: '605'}},
  },
};

test('maps mirror versions through chained upstream browsers without mutating raw data', () => {
  const support = {
    chrome: {version_added: '92', notes: 'In Chrome 92, this works.'},
    edge: 'mirror',
    chrome_android: 'mirror',
    opera_android: 'mirror',
  };
  const before = JSON.stringify(support);
  const {support: resolved, mirrorTargets} = resolveSupport(support, browsers);
  assert.equal(resolved.edge.version_added, '92');
  assert.equal(resolved.chrome_android.version_added, '92');
  assert.equal(resolved.opera_android.version_added, '92');
  assert.equal(resolved.edge.notes, 'In Edge 92, this works.');
  assert.equal(mirrorTargets.opera_android, 'chrome_android');
  assert.equal(JSON.stringify(support), before);
});

test('uses BCD’s Safari version mapping and computes version_last', () => {
  assert.equal(getMatchingBrowserVersion('safari_ios', '12.1', browsers), '12.2');
  const {support} = resolveSupport({
    chrome: {version_added: '79', version_removed: '92'},
  }, browsers);
  assert.equal(support.chrome.version_last, '79');
});
