#!/usr/bin/env node
/**
 * Ensure a shallow checkout of the BCD GitHub repository is available.
 * The checkout lives in .cache (never committed) and is reused on later builds.
 * Set BCD_SOURCE_DIR to use an existing checkout instead, or
 * BCD_REQUIRE_SOURCE=1 to make a network failure fatal in CI.
 */
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const sourceDir = process.env.BCD_SOURCE_DIR
  ? path.resolve(process.env.BCD_SOURCE_DIR)
  : path.join(ROOT, '.cache', 'bcd-source');
const required = process.env.BCD_REQUIRE_SOURCE === '1' || process.env.BCD_REQUIRE_SOURCE === 'true';

function hasSource(dir) {
  return fs.existsSync(path.join(dir, 'package.json')) && fs.existsSync(path.join(dir, 'api'));
}

if (hasSource(sourceDir)) {
  console.log(`Using BCD GitHub source at ${sourceDir}`);
  process.exit(0);
}

if (process.env.BCD_SOURCE_DIR) {
  console.error(`BCD_SOURCE_DIR does not contain a BCD checkout: ${sourceDir}`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(sourceDir), {recursive: true});
fs.rmSync(sourceDir, {recursive: true, force: true});
console.log('Fetching a shallow BCD GitHub source checkout…');
const result = spawnSync(
  'git',
  ['clone', '--depth', '1', 'https://github.com/mdn/browser-compat-data.git', sourceDir],
  {
    cwd: ROOT,
    stdio: 'inherit',
    env: {...process.env, GIT_TERMINAL_PROMPT: '0'},
  },
);

if (result.status === 0 && hasSource(sourceDir)) {
  console.log(`BCD source ready at ${sourceDir}`);
  process.exit(0);
}

if (required) {
  console.error('BCD_REQUIRE_SOURCE is enabled, but the GitHub source could not be fetched.');
  process.exit(1);
}
console.warn('GitHub source unavailable; the generator will use the npm BCD package as a fallback.');
