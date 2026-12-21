import fs from 'node:fs';
import path from 'node:path';

import { getCollections } from '../catalog/collections.js';
import { getCatalogCounts, loadCatalogData } from '../catalog/data.js';
import { resolveCatalogSkillSourcePath } from '../catalog/paths.js';
import { getBrokenInstalledEntries, getInstalledSkills } from '../install/installed.js';
import { getPathAccessStatus } from '../install/targets.js';
import { getActiveLibraryContext } from '../library/active.js';
import { AGENT_PATHS, CONFIG_FILE } from '../paths.js';
import { colors } from '../ui/colors.js';
import { isJsonOutput, log, setJsonResultData } from '../ui/output.js';

export function runDoctor(agentsToCheck = Object.keys(AGENT_PATHS)) {
  const checks = [checkLibrary(), checkConfigFile(), ...agentsToCheck.map(checkAgentTarget)];
  const passed = checks.filter((check) => check.pass).length;
  const summary = { passed, failed: checks.length - passed };

  if (isJsonOutput()) setJsonResultData({ checks, summary });
  else printReport(checks, summary);

  if (summary.failed > 0) process.exitCode = 1;
}

function checkLibrary() {
  const context = getActiveLibraryContext();
  const name = context.mode === 'workspace' ? 'Workspace library' : 'Bundled library';

  try {
    const data = loadCatalogData(context);
    const missing = data.skills.filter((skill) => skill.tier === 'house' && !hasSkillFile(skill, context));
    if (missing.length > 0) {
      const names = missing.map((skill) => skill.name).join(', ');
      return { name, pass: false, detail: `Missing SKILL.md for ${names}` };
    }

    const { house, upstream } = getCatalogCounts(data);
    const collections = getCollections(data).length;
    return {
      name,
      pass: true,
      detail: `${house} vendored + ${upstream} cataloged upstream across ${collections} collections`,
    };
  } catch (cause) {
    return { name, pass: false, detail: `Failed to load skills.json: ${cause.message}` };
  }
}

function hasSkillFile(skill, sourceContext) {
  const skillDir = resolveCatalogSkillSourcePath(skill.name, { sourceContext, skill });
  return fs.existsSync(path.join(skillDir, 'SKILL.md'));
}

function checkConfigFile() {
  const name = 'Config file';
  if (!fs.existsSync(CONFIG_FILE)) {
    return { name, pass: true, detail: `Not created yet; defaults will be used at ${CONFIG_FILE}` };
  }

  try {
    JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    return { name, pass: true, detail: `Readable at ${CONFIG_FILE}` };
  } catch (cause) {
    return { name, pass: false, detail: `Invalid JSON at ${CONFIG_FILE}: ${cause.message}` };
  }
}

function checkAgentTarget(agent) {
  const access = getPathAccessStatus(AGENT_PATHS[agent]);
  const installed = getInstalledSkills(agent).length;
  const broken = getBrokenInstalledEntries(agent).length;
  const detail = [access.detail, `${installed} installed`];
  if (broken > 0) detail.push(`${broken} broken entries`);

  return { name: `${agent} target`, pass: access.pass && broken === 0, detail: detail.join(' · ') };
}

function printReport(checks, { passed, failed }) {
  const { bold, dim, green, red, reset } = colors;

  log(`\n${bold}AI Agent Skills Doctor${reset}`);
  log(`${dim}Checking the library, config, and install targets.${reset}\n`);
  for (const { name, pass, detail } of checks) {
    log(`  [${pass ? green : red}${bold}${pass ? 'PASS' : 'FAIL'}${reset}] ${name}`);
    log(`      ${dim}${detail}${reset}`);
    log('');
  }
  log(
    `${bold}Summary:${reset} ${green}${passed} passed${reset}, ${failed > 0 ? red : dim}${failed} failed${reset}\n`,
  );
}
