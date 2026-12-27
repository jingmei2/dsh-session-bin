/**
 * Compatibility contract tests.
 *
 * Regressions this file guards against:
 *   1. A manifest range left at `<0.3.0-0` makes DSH 0.3.0-rc.1 deny the
 *      bundle at startup, even though no 0.3 surface the plugin uses changed.
 *   2. The modal backdrop reuses the drag/drop mask token, which is a white
 *      overlay in the light theme (`--dsw-alias-bg-mask-drop`), so the whole
 *      screen flashes white instead of dimming behind a confirm dialog.
 *   3. DSH 0.4 removes `Workspace.path` in favour of environments, so both the
 *      manifest range and the main-directory lookup must cover 0.4.0-rc.1.
 */
import { strict as assert } from 'node:assert';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8');

const RANGE_03 = '>=0.3.0-rc.1 <0.4.0-0';
const RANGE_04 = '>=0.4.0-rc.1 <0.5.0-0';

test('engines.dsh accepts the running 0.3.0-rc.1 and 0.4.0-rc.1 lines', () => {
  assert.ok(
    pkg.engines.dsh.includes(RANGE_03),
    `engines.dsh must include ${RANGE_03}, got ${pkg.engines.dsh}`,
  );
  assert.ok(
    pkg.engines.dsh.includes(RANGE_04),
    `engines.dsh must include ${RANGE_04}, got ${pkg.engines.dsh}`,
  );
});

test('every DSH peer dependency accepts 0.3.0 and 0.4.0 as well', () => {
  for (const [name, range] of Object.entries(pkg.peerDependencies)) {
    if (!name.startsWith('@deepseek-ai/dsh-')) continue;
    assert.ok(
      range.includes(RANGE_03),
      `${name} must include ${RANGE_03}, got ${range}`,
    );
    assert.ok(
      range.includes(RANGE_04),
      `${name} must include ${RANGE_04}, got ${range}`,
    );
  }
});

test('the manifest declares 0.3.0-rc.1 and 0.4.0-rc.1 compatible everywhere it can', () => {
  assert.ok(pkg.dsh.compatibility.dsh.includes(RANGE_03));
  assert.equal(pkg.dsh.compatibility.dshReleases['0.3.0-rc.1'], 'compatible');
  assert.ok(pkg.dshhub.compatibility.dsh.includes(RANGE_03));
  assert.ok(pkg.dsh.compatibility.dsh.includes(RANGE_04));
  assert.equal(pkg.dsh.compatibility.dshReleases['0.4.0-rc.1'], 'compatible');
  assert.ok(pkg.dshhub.compatibility.dsh.includes(RANGE_04));
});

test('mainDirectoryOf reads the 0.4 environment table when Workspace.path is gone', async () => {
  const { mainDirectoryOf } = await import('../index.js');
  const reg = { environments: { mainDirectory: (id) => (id === 'env-1' ? '/tmp/work' : undefined) } };
  assert.equal(mainDirectoryOf(reg, { defaultEnvironmentId: 'env-1' }), '/tmp/work');
  assert.equal(mainDirectoryOf(reg, { path: '/tmp/old' }), '/tmp/old');
  assert.equal(mainDirectoryOf(reg, {}), undefined);
  assert.equal(mainDirectoryOf(undefined, undefined), undefined);
});

test('the modal backdrop uses the modal mask token, not the drop token', () => {
  assert.match(client, /\.dst-backdrop\{[^}]*background:var\(--dsw-alias-bg-mask-1,/);
  assert.doesNotMatch(client, /\.dst-backdrop\{[^}]*bg-mask-drop/);
});
