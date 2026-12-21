import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { openSource } from '../sources/discover.js';
import { parseSource } from '../sources/parse.js';

const CLI_PATH = fileURLToPath(new URL('../../bin/cli.js', import.meta.url));

const URL_OPENERS = { darwin: 'open', win32: 'explorer' };

export function openInBrowser(url) {
  if (!/^https?:\/\//.test(url)) return;
  spawnSync(URL_OPENERS[process.platform] || 'xdg-open', [url], { stdio: 'ignore' });
}

export function runCliMutation(args) {
  return spawnSync(process.execPath, [CLI_PATH, ...args], {
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}

export function discoverSourceSkillsForCatalog(source) {
  const parsed = parseSource(source);
  if (parsed.type !== 'github') {
    throw new Error('Add From Repo only accepts GitHub repos like owner/repo.');
  }

  const { skills } = openSource(source, { parsed });
  if (skills.length === 0) throw new Error('No skills found in that repo.');
  return skills;
}
