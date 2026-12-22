import path from 'node:path';

import { getInstalledSkillsInPath } from '../install/installed.js';
import { readInstalledMeta } from '../install/metadata.js';
import { findOrigin } from '../install/origin.js';
import { SCOPES, SKILL_META_FILE } from '../paths.js';
import { haveSameFiles } from '../security/files.js';
import { colors } from '../ui/colors.js';
import { isJsonOutput, log, setJsonResultData, warn } from '../ui/output.js';

const STATUS_MARKS = {
  ok: `${colors.green}✓${colors.reset}`,
  warning: `${colors.yellow}↑${colors.reset}`,
  unknown: `${colors.dim}?${colors.reset}`,
};

/** Compare each installed skill with the current version at its source. */
export function checkSkills(scope) {
  const results = (scope ? [scope] : ['global', 'project']).flatMap((name) => checkScope(name));
  const report = {
    checked: results.length,
    updatesAvailable: results.filter(({ status }) => status === 'warning').length,
    results,
  };
  if (isJsonOutput()) setJsonResultData(report);
  else printReport(report);
}

function checkScope(scope) {
  return getInstalledSkillsInPath(SCOPES[scope]).map((name) => {
    const folder = path.join(SCOPES[scope], name);
    const meta = readInstalledMeta(folder);
    return { scope, name, ...checkSkill(name, folder, meta), sourceType: meta?.sourceType ?? null };
  });
}

function checkSkill(name, folder, meta) {
  if (!meta) return { status: 'unknown', detail: 'not installed by ai-agent-skills' };
  try {
    const { dir } = findOrigin(name, folder, meta).open();
    return haveSameFiles(dir, folder, { except: SKILL_META_FILE })
      ? { status: 'ok', detail: 'up to date' }
      : { status: 'warning', detail: 'differs from its source' };
  } catch (cause) {
    return { status: 'unknown', detail: `could not compare: ${cause.message.split('\n')[0]}` };
  }
}

function printReport({ checked, updatesAvailable, results }) {
  log(`\n${colors.bold}Checking installed skills...${colors.reset}\n`);
  for (const { name, status, detail } of results) {
    log(`  ${STATUS_MARKS[status]} ${name}${colors.dim}      ${detail}${colors.reset}`);
  }

  if (checked === 0) {
    warn('No installed skills found');
    return;
  }
  log('');
  if (updatesAvailable === 0) {
    log(`${colors.dim}Checked ${checked} skill(s). None of them needs an update.${colors.reset}`);
    return;
  }

  log(`${updatesAvailable} skill(s) differ from their source. To replace them with the current version:`);
  for (const scope of ['global', 'project']) {
    if (results.some((result) => result.scope === scope && result.status === 'warning')) {
      log(`  ${colors.cyan}npx ai-agent-skills sync --all --${scope}${colors.reset}`);
    }
  }
}
