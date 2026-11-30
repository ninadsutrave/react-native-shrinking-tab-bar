// Publishes the version in package.json if npm doesn't have it yet, then tags
// it and creates a GitHub release from its CHANGELOG.md section. Run by the
// Release workflow once the Version Packages pull request is merged.
//
// It uses `npm publish` so trusted publishing (OIDC) adds provenance on its own.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, {
    stdio: ['ignore', 'pipe', 'inherit'],
    encoding: 'utf8',
    ...opts,
  });

const { name, version } = JSON.parse(readFileSync('package.json', 'utf8'));
const tag = `v${version}`;

let published = false;
try {
  published =
    run('npm', ['view', `${name}@${version}`, 'version']).trim() === version;
} catch {
  // npm view exits non-zero when the version doesn't exist.
}

if (published) {
  console.log(`${name}@${version} is already on npm.`);
} else {
  // Build, pack once, check that exact tarball, and publish that same file.
  // 0.2.0 went out without lib/ because the build never ran on the release path.
  execFileSync('yarn', ['prepare'], { stdio: 'inherit' });
  mkdirSync('.release', { recursive: true });
  const file = run('npm', [
    'pack',
    '--ignore-scripts',
    '--silent',
    '--pack-destination',
    '.release',
  ])
    .trim()
    .split('\n')
    .pop();
  const tarball = `.release/${file}`;
  // Throws (and stops the release) if an app couldn't install and use it.
  execFileSync('node', ['scripts/check-package.mjs', tarball], {
    stdio: 'inherit',
  });
  execFileSync('npm', ['publish', tarball, '--access', 'public'], {
    stdio: 'inherit',
  });
  console.log(`Published ${name}@${version}.`);

  // Check what npm actually serves, not just what we uploaded. A failure here
  // turns the workflow red so a broken release can be fixed within the hour.
  let verified = false;
  for (let attempt = 1; attempt <= 10 && !verified; attempt++) {
    try {
      execFileSync(
        'node',
        ['scripts/check-package.mjs', '--registry', `${name}@${version}`],
        {
          stdio: 'inherit',
        }
      );
      verified = true;
    } catch {
      console.log(
        `Registry check ${attempt} failed, retrying in 30 s (npm can take a moment).`
      );
      execFileSync('sleep', ['30']);
    }
  }
  if (!verified) {
    throw new Error(
      `${name}@${version} is on npm but failed the install check. Fix it now.`
    );
  }
}

const remoteTags = run('git', ['ls-remote', '--tags', 'origin', tag]).trim();
if (!remoteTags) {
  // Tag the commit that set this version (the Version Packages merge), not
  // whatever commit this run happens to be on. Needs full history.
  // -S also matches the later commit that bumps the version away, so take
  // the oldest match: the commit that added it.
  const versionCommit =
    run('git', [
      'log',
      '--reverse',
      '--format=%H',
      `-S"version": "${version}"`,
      '--',
      'package.json',
    ])
      .trim()
      .split('\n')[0] || 'HEAD';
  run('git', ['tag', tag, versionCommit]);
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
      : changelog
          .slice(
            changelog.indexOf('\n', start) + 1,
            next === -1 ? undefined : next
          )
          .trim();
  writeFileSync('.release-notes.md', notes + '\n');
  run('gh', [
    'release',
    'create',
    tag,
    '--title',
    tag,
    '--notes-file',
    '.release-notes.md',
  ]);
  console.log(`Created GitHub release ${tag}.`);
}
