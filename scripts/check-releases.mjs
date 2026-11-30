// Checks that npm, git tags and GitHub releases agree: every version on npm
// has a vX.Y.Z tag whose package.json says that version, and a GitHub
// release. Runs at the end of every Release workflow.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const run = (cmd, args) =>
  execFileSync(cmd, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

const { name } = JSON.parse(readFileSync('package.json', 'utf8'));
const versions = JSON.parse(
  run('npm', ['view', name, 'versions', '--json', '--prefer-online'])
);
const tags = new Set(
  run('git', ['ls-remote', '--tags', 'origin'])
    .split('\n')
    .map((line) => line.split('refs/tags/')[1])
    .filter((t) => t && !t.endsWith('^{}'))
);
const releases = new Set(
  JSON.parse(
    run('gh', ['release', 'list', '--limit', '200', '--json', 'tagName'])
  ).map((r) => r.tagName)
);

const problems = [];
for (const version of versions) {
  const tag = `v${version}`;
  if (!tags.has(tag)) {
    problems.push(`${version} is on npm but there is no ${tag} tag`);
    continue;
  }
  run('git', [
    'fetch',
    '--quiet',
    'origin',
    `refs/tags/${tag}:refs/tags/${tag}`,
  ]);
  const tagged = JSON.parse(
    run('git', ['show', `${tag}:package.json`])
  ).version;
  if (tagged !== version) {
    problems.push(
      `${tag} points to a commit whose package.json says ${tagged}`
    );
  }
  if (!releases.has(tag)) problems.push(`${tag} has no GitHub release`);
}

if (problems.length) {
  console.error('npm, tags and GitHub releases disagree:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(
  `✓ ${versions.length} npm versions each have a matching tag and GitHub release`
);
