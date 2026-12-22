#!/usr/bin/env node
// Rebuilds vendor/tui: https://github.com/vercel-labs/tui as plain modules. `index.js` has every native part,
// `agent.js` the agent server and `prompt.js` the prompts. They share their common code.
//
// The npm package brings a native compiler of about 230 MB that this CLI never runs, so it is not a dependency.
// To update: change VERSION, run `npm run vendor:tui`, then `npm test`.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { ROOT_DIR } from '../src/paths.js';

const VERSION = '0.5.3';
const ESBUILD = 'esbuild@0.25.12';
const ENTRIES = {
  index: './package/dist/index.js',
  agent: './package/dist/agent/index.js',
  prompt: './package/dist/prompt/prompt.js',
};

const target = path.join(ROOT_DIR, 'vendor', 'tui');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-tui-'));
const run = (command, args) =>
  execFileSync(command, args, { cwd: temporary, stdio: ['ignore', 'pipe', 'inherit'] });

try {
  run('npm', ['pack', `tui@${VERSION}`, '--silent']);
  run('tar', ['-xzf', `tui-${VERSION}.tgz`]);
  for (const [name, file] of Object.entries(ENTRIES)) {
    fs.writeFileSync(path.join(temporary, `${name}.js`), `export * from '${file}';\n`);
  }
  run('npx', [
    '--yes',
    ESBUILD,
    ...Object.keys(ENTRIES).map((name) => `${name}.js`),
    '--bundle',
    '--splitting',
    '--chunk-names=shared-[hash]',
    '--platform=node',
    '--format=esm',
    '--target=node22',
    '--legal-comments=inline',
    `--banner:js=// tui ${VERSION}, Copyright Vercel, Inc. Apache-2.0: see LICENSE in this folder. Built by scripts/vendor-tui.js; do not edit.`,
    '--outdir=built',
  ]);
  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(path.join(temporary, 'built'), target, { recursive: true });
  fs.copyFileSync(path.join(temporary, 'package', 'LICENSE'), path.join(target, 'LICENSE'));
  for (const file of fs.readdirSync(target)) {
    console.log(`vendor/tui/${file}: ${fs.statSync(path.join(target, file)).size} bytes`);
  }
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
