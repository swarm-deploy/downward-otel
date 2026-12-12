#!/bin/sh
set -eu

if [ "$#" -gt 1 ]; then
  echo 'Usage: npm test [-- /path/to/downward/node]' >&2
  exit 2
fi

if [ "$#" -eq 1 ]; then
  sdk_source=$(cd "$1" && pwd)
fi
cd "$(dirname "$0")/.."
if [ "$#" -eq 0 ]; then
  sdk_source=$(node -p "'@swarm-deploy/downward@' + require('./package.json').dependencies['@swarm-deploy/downward']")
fi
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

npm pack "$sdk_source" --ignore-scripts --json --pack-destination "$work" > "$work/sdk-pack.json"
npm pack --ignore-scripts --json --pack-destination "$work" > "$work/detector-pack.json"

cp test/package.json test/package-lock.json test/*.cjs test/types.cts "$work/"
cd "$work"
cp package-lock.json fixture-lock.json
node <<'NODE'
const assert = require('node:assert/strict');
const [sdk] = require('./sdk-pack.json');
const [detector] = require('./detector-pack.json');

assert.equal(sdk.name, '@swarm-deploy/downward');
assert.equal(detector.name, '@swarm-deploy/downward-otel');
for (const pack of [sdk, detector]) {
  assert.deepEqual(pack.files.map(file => file.path).sort(), [
    'README.md', 'index.d.ts', 'index.js', 'package.json',
  ]);
}
NODE

sdk_archive=$(node -p "require('./sdk-pack.json')[0].filename")
detector_archive=$(node -p "require('./detector-pack.json')[0].filename")
if [ "$#" -eq 1 ]; then
  set -- "./$sdk_archive"
fi
npm install --package-lock-only --ignore-scripts --no-audit --no-fund "./$detector_archive" "$@"
npm ci --omit=dev --ignore-scripts --no-audit --no-fund

env -i PATH="$PATH" node - "$@" <<'NODE'
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const localSDK = process.argv[2];
const [sdk] = require('./sdk-pack.json');
const [detector] = require('./detector-pack.json');
const { packages } = require('./package-lock.json');
const { packages: fixturePackages } = require('./fixture-lock.json');
const detectorManifest = require(`./node_modules/${detector.name}/package.json`);
assert.deepEqual(detectorManifest.dependencies, { [sdk.name]: sdk.version });
for (const [path, entry] of Object.entries(fixturePackages)) {
  if (path !== '') {
    assert.equal(packages[path].version, entry.version, path);
    assert.equal(packages[path].integrity, entry.integrity, path);
  }
}
for (const pack of [sdk, detector]) {
  const entry = packages[`node_modules/${pack.name}`];
  assert.equal(entry.version, pack.version);
  if (pack === sdk && !localSDK) {
    assert.equal(Object.hasOwn(packages[''].dependencies, sdk.name), false);
    assert.match(entry.resolved, /^https:/);
  } else {
    assert.equal(entry.resolved, `file:${pack.filename}`);
  }
  assert.equal(entry.integrity, pack.integrity);
}
const detectorRequire = createRequire(require.resolve(detector.name));
assert.equal(detectorRequire.resolve(sdk.name), require.resolve(sdk.name));
assert.throws(() => require.resolve('typescript'), { code: 'MODULE_NOT_FOUND' });
assert.equal(require(sdk.name).load().task.slot, null);
assert.deepEqual(require(detector.name).downwardDetector.detect(), { attributes: {} });
NODE

env -i PATH="$PATH" node --test detector.test.cjs otel.test.cjs

npm ci --include=dev --ignore-scripts --no-audit --no-fund
./node_modules/.bin/tsc --version
./node_modules/.bin/tsc --noEmit --strict --module node16 types.cts

tar -tzf "$sdk_archive"
tar -tzf "$detector_archive"
