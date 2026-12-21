import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { findSkillByName, loadCatalogData } from '../catalog/data.js';
import { resolveCatalogSkillSourcePath } from '../catalog/paths.js';
import { readInstalledMeta } from '../install/metadata.js';
import { getCatalogContextFromMeta } from '../library/active.js';
import { SCOPES } from '../paths.js';
import { colors } from '../ui/colors.js';
import { isJsonOutput, log, setJsonResultData, warn } from '../ui/output.js';

const STATUS_MARKS = {
  ok: `${colors.green}\u2713${colors.reset}`,
  warning: `${colors.yellow}\u2191${colors.reset}`,
  unknown: `${colors.dim}?${colors.reset}`,
};

export function checkSkills(scope) {
  const report = collectReport(scope ? [scope] : ['global', 'project']);
  if (isJsonOutput()) setJsonResultData(report);
  else printReport(report);
}

function collectReport(scopes) {
  const results = [];

  for (const scope of scopes) {
    for (const name of listSkillFolders(SCOPES[scope])) {
      const meta = readInstalledMeta(path.join(SCOPES[scope], name));
      results.push({ scope, name, ...checkSource(name, meta), sourceType: meta?.sourceType ?? null });
    }
  }

  const updatesAvailable = results.filter(({ status }) => status === 'warning').length;
  return { checked: results.length, updatesAvailable, results };
}

function listSkillFolders(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(dir, entry.name, 'SKILL.md')))
    .map((entry) => entry.name);
}

function checkSource(name, meta) {
  if (!meta) return { status: 'unknown', detail: 'no source metadata (manually installed)' };

  const { sourceType } = meta;
  if (sourceType === 'catalog' || sourceType === 'registry') return checkCatalogSource(name, meta);

  const repo = meta.repo || meta.url;
  if (sourceType === 'github' && repo) return checkGitHubSource(repo);
  return { status: 'ok', detail: sourceType };
}

function checkGitHubSource(repo) {
  try {
    execFileSync('git', ['ls-remote', '--exit-code', `https://github.com/${repo}.git`, 'HEAD'], {
      stdio: 'pipe',
      timeout: 10000,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    });
    return { status: 'ok', detail: 'up to date' };
  } catch {
    return { status: 'warning', detail: `update may be available (${repo})` };
  }
}

function checkCatalogSource(name, meta) {
  const sourceContext = getCatalogContextFromMeta(meta);
  if (!sourceContext) {
    return {
      status: 'unknown',
      detail: 'workspace source unavailable (run from inside the workspace or reinstall)',
    };
  }

  let skill;
  try {
    skill = findSkillByName(loadCatalogData(sourceContext), name);
  } catch {
    return { status: 'unknown', detail: `cannot read the library at ${sourceContext.rootDir}` };
  }
  const sourcePath = skill
    ? resolveCatalogSkillSourcePath(name, { sourceContext, skill })
    : path.join(sourceContext.skillsDir, name);
  return fs.existsSync(sourcePath)
    ? { status: 'ok', detail: 'up to date' }
    : { status: 'unknown', detail: 'not in current catalog' };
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
  if (updatesAvailable > 0) {
    log(
      `${updatesAvailable} update(s) may be available. Run ${colors.cyan}npx ai-agent-skills sync${colors.reset} to refresh them.`,
    );
    return;
  }
  log(`${colors.dim}All ${checked} skill(s) checked.${colors.reset}`);
  log(
    `${colors.dim}Use npx ai-agent-skills sync when you want to refresh installed skills anyway.${colors.reset}`,
  );
}
