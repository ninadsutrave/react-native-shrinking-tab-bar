// Publishes the version in package.json if npm doesn't have it yet, then tags
// it and creates a GitHub release from its CHANGELOG.md section. Run by the
// Release workflow once the Version Packages pull request is merged.
//
// It uses `npm publish` so trusted publishing (OIDC) adds provenance on its own.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', ...opts });

const { name, version } = JSON.parse(readFileSync('package.json', 'utf8'));
const tag = `v${version}`;

let published = false;
try {
  published = run('npm', ['view', `${name}@${version}`, 'version']).trim() === version;
} catch {
  // npm view exits non-zero when the version doesn't exist.
}

if (published) {
  console.log(`${name}@${version} is already on npm.`);
} else {
  // Build first and check the tarball: 0.2.0 went out without lib/ because
  // the build never ran. Refuse to publish anything that can't be imported.
  execFileSync('yarn', ['prepare'], { stdio: 'inherit' });
  // npm 11 prints an array of packages, newer npm may print one object (or
  // an object keyed by package name).
  const out = JSON.parse(run('npm', ['pack', '--dry-run', '--json', '--ignore-scripts']));
  const packed = Array.isArray(out) ? out[0] : out.files ? out : Object.values(out)[0];
  if (!packed?.files) {
    throw new Error(`Not publishing: can't read npm pack output: ${JSON.stringify(out).slice(0, 300)}`);
  }
  const files = new Set(packed.files.map((f) => f.path));
  const required = ['lib/module/index.js', 'lib/module/glass.js', 'lib/typescript/src/index.d.ts'];
  const missing = required.filter((f) => !files.has(f));
  if (missing.length) {
    throw new Error(`Not publishing: the package is missing ${missing.join(', ')}`);
  }
  execFileSync('npm', ['publish', '--access', 'public', '--ignore-scripts'], { stdio: 'inherit' });
  console.log(`Published ${name}@${version}.`);
}

const remoteTags = run('git', ['ls-remote', '--tags', 'origin', tag]).trim();
if (!remoteTags) {
  run('git', ['tag', tag]);
  run('git', ['push', 'origin', tag]);
  console.log(`Pushed tag ${tag}.`);
}

let hasRelease = true;
try {
  run('gh', ['release', 'view', tag]);
} catch {
  hasRelease = false;
}
if (!hasRelease) {
  const changelog = readFileSync('CHANGELOG.md', 'utf8');
  const start = changelog.indexOf(`## ${version}`);
  const next = start === -1 ? -1 : changelog.indexOf('\n## ', start + 1);
  const notes =
    start === -1
      ? `See CHANGELOG.md.`
      : changelog.slice(changelog.indexOf('\n', start) + 1, next === -1 ? undefined : next).trim();
  writeFileSync('.release-notes.md', notes + '\n');
  run('gh', ['release', 'create', tag, '--title', tag, '--notes-file', '.release-notes.md']);
  console.log(`Created GitHub release ${tag}.`);
}
