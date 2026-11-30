// Checks a packed tarball the way an app would see it after `npm install`.
//
//   node scripts/check-package.mjs              packs the working tree as it is (no build)
//   node scripts/check-package.mjs pkg.tgz      checks that tarball
//   node scripts/check-package.mjs --registry react-native-shrinking-tab-bar@0.2.1
//                                               downloads it from npm and checks it
//
// Tests and typecheck resolve the package to src/, so they never see what's
// published. 0.2.0 shipped without lib/ and nothing noticed. This checks the
// tarball itself: entry points exist, every import in lib/ resolves, the pure
// modules run, and TypeScript can use the published types.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { builtinModules, createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Inside the repo, so the app's peers (react-native, reanimated, types)
// resolve from the repo's node_modules, like they would in a real app.
const work = path.join(root, '.pack-check');
const pkgDir = path.join(work, 'node_modules', 'react-native-shrinking-tab-bar');

const problems = [];
const fail = (msg) => problems.push(msg);
const sh = (cmd, args, cwd = root) =>
  execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

// ------------------------------------------------------------ get the tarball

rmSync(work, { recursive: true, force: true });
mkdirSync(pkgDir, { recursive: true });
// Its own package.json stops Node treating the app as part of this repo, which
// would resolve the package name to the repo's own lib/ (self-reference).
writeFileSync(path.join(work, 'package.json'), '{ "name": "pack-check", "private": true }\n');

const args = process.argv.slice(2);
let tarball;
if (args[0] === '--registry') {
  tarball = path.join(work, sh('npm', ['pack', args[1], '--silent'], work).trim().split('\n').pop());
} else if (args[0]) {
  tarball = path.resolve(args[0]);
} else {
  const name = sh('npm', ['pack', '--ignore-scripts', '--silent', '--pack-destination', work]).trim();
  tarball = path.join(work, name.split('\n').pop());
}
sh('tar', ['-xzf', tarball, '-C', pkgDir, '--strip-components=1']);

const pkg = JSON.parse(readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
const files = listFiles(pkgDir);
console.log(`Checking ${pkg.name}@${pkg.version} (${files.length} files)`);

function listFiles(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? listFiles(full, base) : [path.relative(base, full)];
  });
}

// ------------------------------------------------------- 1. entry points exist

const targets = new Set([pkg.main, pkg.types].filter(Boolean));
const collect = (value) => {
  if (typeof value === 'string') targets.add(value);
  else if (value && typeof value === 'object') Object.values(value).forEach(collect);
};
collect(pkg.exports);
for (const target of targets) {
  if (!existsSync(path.join(pkgDir, target))) {
    fail(`package.json points to ${target}, which is not in the package`);
  }
}

// Nothing that belongs only to the repo.
for (const f of files) {
  if (/^(example|demo|website|test|scripts|builds|docs)\//.test(f) || /\.test\./.test(f)) {
    fail(`${f} should not be published`);
  }
}

// -------------------------------- 2. every import in the built code resolves

const allowed = new Set([
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
]);
const packageName = (spec) =>
  spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
const stripComments = (code) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const specifiers = (code) =>
  [...stripComments(code).matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)["']([^"']+)["']/g)].map(
    (m) => m[1]
  );

for (const file of files.filter((f) => /^lib\/.*\.(js|d\.ts)$/.test(f))) {
  const code = readFileSync(path.join(pkgDir, file), 'utf8');
  for (const spec of specifiers(code)) {
    if (spec.startsWith('.')) {
      const base = path.join(path.dirname(file), spec);
      const candidates = file.endsWith('.d.ts')
        ? [base, `${base}.d.ts`, base.replace(/\.js$/, '.d.ts'), path.join(base, 'index.d.ts')]
        : [base];
      if (!candidates.some((c) => files.includes(path.normalize(c)))) {
        fail(`${file} imports ${spec}, which is not in the package`);
      }
    } else if (!builtinModules.includes(spec) && !allowed.has(packageName(spec))) {
      fail(`${file} imports ${spec}, which is not a dependency or peer dependency`);
    }
  }
}

// ----------------------------- 3. an app resolves the package to lib/, not src/

const consumer = path.join(work, 'app');
mkdirSync(consumer, { recursive: true });
const appRequire = createRequire(path.join(consumer, 'index.js'));
for (const entry of ['react-native-shrinking-tab-bar', 'react-native-shrinking-tab-bar/glass']) {
  try {
    const resolved = path.relative(pkgDir, appRequire.resolve(entry));
    if (!resolved.startsWith('lib/')) fail(`${entry} resolves to ${resolved}, expected lib/`);
  } catch (e) {
    fail(`${entry} does not resolve: ${e.message.split('\n')[0]}`);
  }
}

// Bundlers that ignore `exports` (Snack, Metro before RN 0.79 unless package
// exports are switched on) find a subpath as a file or a folder with its own
// package.json. Each subpath needs one of those too.
for (const sub of Object.keys(pkg.exports ?? {})) {
  if (sub === '.' || sub.endsWith('.json')) continue;
  const rel = sub.replace(/^\.\//, '');
  const folderPkg = path.join(pkgDir, rel, 'package.json');
  if (existsSync(folderPkg)) {
    const { main, types } = JSON.parse(readFileSync(folderPkg, 'utf8'));
    for (const [field, target] of Object.entries({ main, types })) {
      if (!target || !existsSync(path.join(pkgDir, rel, target))) {
        fail(`${rel}/package.json "${field}" points to ${target}, which is not in the package`);
      }
    }
  } else if (!existsSync(path.join(pkgDir, `${rel}.js`))) {
    fail(`${pkg.name}/${rel} only resolves through "exports"; add ${rel}/package.json for bundlers that ignore it`);
  }
}

// ----------------------------------- 4. the pure modules run and behave

const load = async (file) => import(pathToFileURL(path.join(pkgDir, 'lib/module', file)).href);
try {
  const { stepScroll, DEFAULT_SCROLL_BEHAVIOR } = await load('scroll.js');
  let state = { lastY: 0, travel: 0, collapsed: false };
  for (let y = 0; y <= 200; y += 10) {
    state = stepScroll(state, state.collapsed, y, 1000, DEFAULT_SCROLL_BEHAVIOR);
  }
  if (!state.collapsed) fail('stepScroll did not collapse after scrolling down 200 pt');
  for (let y = 190; y >= 150; y -= 10) {
    state = stepScroll(state, state.collapsed, y, 1000, DEFAULT_SCROLL_BEHAVIOR);
  }
  if (state.collapsed) fail('stepScroll did not expand after scrolling up 50 pt');

  const { combine, presets } = await load('presets.js');
  const merged = combine(presets.compact, false, { colors: { activeTint: '#FFFFFF' } });
  if (merged.colors?.activeTint !== '#FFFFFF' || !merged.sizes) {
    fail('combine() did not merge options');
  }
} catch (e) {
  fail(`running the built modules failed: ${e.message}`);
}

// ------------------------------- 5. TypeScript can use the published types

writeFileSync(
  path.join(consumer, 'index.tsx'),
  `import {
  ShrinkingTabBar,
  combine,
  presets,
  useShrinkingTabBar,
  useShrinkingTabBarInset,
  useShrinkingTabBarScrollHandler,
  useShrinkingTabBarScrollListener,
  type ShrinkingTabBarOptions,
  type ShrinkingTabBarProps,
} from 'react-native-shrinking-tab-bar';
import { glass } from 'react-native-shrinking-tab-bar/glass';

const options: ShrinkingTabBarOptions = combine(presets.vibrant, glass(), {
  collapseMode: 'icons',
  keepExpandedWithScreenReader: true,
});
export const parts = [
  ShrinkingTabBar,
  useShrinkingTabBar,
  useShrinkingTabBarInset,
  useShrinkingTabBarScrollHandler,
  useShrinkingTabBarScrollListener,
  options,
];
export type Props = ShrinkingTabBarProps;
`
);
// `bundler` follows "exports"; `node10` (still common in older RN apps) ignores
// them and needs the types fields and the subpath folders.
for (const moduleResolution of ['bundler', 'node10']) {
  writeFileSync(
    path.join(consumer, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noEmit: true,
        jsx: 'react-jsx',
        module: moduleResolution === 'bundler' ? 'esnext' : 'commonjs',
        moduleResolution,
        target: 'esnext',
        lib: ['esnext'],
        skipLibCheck: true,
        esModuleInterop: true,
        ignoreDeprecations: '6.0',
        // Look for @types and peers in the repo, the package only in .pack-check.
        typeRoots: [path.join(root, 'node_modules/@types')],
      },
      files: ['index.tsx'],
    })
  );
  try {
    sh(path.join(root, 'node_modules/.bin/tsc'), ['-p', consumer]);
  } catch (e) {
    fail(`TypeScript (moduleResolution ${moduleResolution}) can't use the published types:\n${e.stdout || e.message}`);
  }
}

// --------------------------------------------------------------------- result

if (problems.length) {
  console.error(`\n✗ ${pkg.name}@${pkg.version} is not safe to publish:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
rmSync(work, { recursive: true, force: true });
console.log(`✓ ${pkg.name}@${pkg.version} looks right to an app installing it`);
