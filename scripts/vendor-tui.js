#!/usr/bin/env node
// Rebuilds vendor/tui/index.js: the parts of https://github.com/vercel-labs/tui that the browser uses, in one file.
//
// The npm package brings a native compiler of about 230 MB that this CLI never runs, so it is not a dependency.
// To update: change VERSION, run `npm run vendor:tui`, then `npm test`.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { ROOT_DIR } from '../src/paths.js';

const VERSION = '0.5.2';
const ESBUILD = 'esbuild@0.25.12';
const EXPORTS = [
  'Input',
  'createMarkdown',
  'createTestApp',
  'defaultTheme',
  'drawBox',
  'inset',
  'matchesShortcut',
  'mergeStyles',
  'paint',
  'runApp',
  'split',
  'text',
  'truncate',
  'widthOf',
  'wrap',
];

const target = path.join(ROOT_DIR, 'vendor', 'tui');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-tui-'));
const run = (command, args) =>
  execFileSync(command, args, { cwd: temporary, stdio: ['ignore', 'pipe', 'inherit'] });

try {
  run('npm', ['pack', `tui@${VERSION}`, '--silent']);
  run('tar', ['-xzf', `tui-${VERSION}.tgz`]);
  fs.writeFileSync(
    path.join(temporary, 'entry.js'),
    `export { ${EXPORTS.join(', ')} } from './package/dist/index.js';\n`,
  );
  run('npx', [
    '--yes',
    ESBUILD,
    'entry.js',
    '--bundle',
    '--platform=node',
    '--format=esm',
    '--target=node22',
    '--legal-comments=inline',
    `--banner:js=// tui ${VERSION}, Copyright Vercel, Inc. Apache-2.0: see LICENSE in this folder. Built by scripts/vendor-tui.js; do not edit.`,
    '--outfile=index.js',
  ]);
  fs.mkdirSync(target, { recursive: true });
  fs.copyFileSync(path.join(temporary, 'index.js'), path.join(target, 'index.js'));
  fs.copyFileSync(path.join(temporary, 'package', 'LICENSE'), path.join(target, 'LICENSE'));
  console.log(
    `vendor/tui/index.js: tui ${VERSION}, ${fs.statSync(path.join(target, 'index.js')).size} bytes`,
  );
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
