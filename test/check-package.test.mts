/// <reference types="node" />
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// The release guard is only worth having if it fails. Pack the package the
// way 0.2.0 went out (source only, no build) and make sure it's rejected.
test('check-package rejects a tarball without the built lib/', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'unbuilt-'));
  try {
    for (const f of ['package.json', 'README.md', 'LICENSE', 'src']) {
      cpSync(path.join(root, f), path.join(dir, f), { recursive: true });
    }
    const pack = spawnSync('npm', ['pack', '--ignore-scripts', '--silent'], {
      cwd: dir,
      encoding: 'utf8',
    });
    assert.equal(pack.status, 0, pack.stderr);
    const tarball = path.join(dir, pack.stdout.trim().split('\n').pop()!);

    const check = spawnSync('node', ['scripts/check-package.mjs', tarball], {
      cwd: root,
      encoding: 'utf8',
    });
    assert.equal(check.status, 1, 'an unbuilt package must fail the check');
    assert.match(check.stderr, /lib\/module\/index\.js, which is not in the package/);
    assert.match(check.stderr, /does not resolve/);
    assert.match(check.stderr, /TypeScript \(moduleResolution bundler\) can't use the published types/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(path.join(root, '.pack-check'), { recursive: true, force: true });
  }
});
