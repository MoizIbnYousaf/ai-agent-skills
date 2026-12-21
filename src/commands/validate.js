import fs from 'node:fs';
import path from 'node:path';

import { validateCatalogData } from '../catalog/data.js';
import { generatedDocsAreInSync } from '../catalog/docs.js';
import { resolveCatalogSkillSourcePath } from '../catalog/paths.js';
import { getActiveLibraryContext } from '../library/active.js';
import { MAX_SKILL_SIZE } from '../paths.js';
import { getDirectorySize } from '../security/files.js';
import { validateSkillName } from '../security/input.js';
import { parseSkillMarkdown } from '../skills/frontmatter.js';
import { expandPath } from '../sources/parse.js';
import { colors } from '../ui/colors.js';
import { isJsonOutput, log, setJsonResultData } from '../ui/output.js';

const BYTES_PER_MB = 1024 * 1024;

/** Check a skill folder. Without a path inside a library of your own, check the whole library. */
export function runValidate(targetPath) {
  const context = getActiveLibraryContext();
  const isLibrary = !targetPath && context.mode === 'workspace';
  const target = isLibrary ? context.rootDir : expandPath(targetPath || '.');
  const result = isLibrary ? validateLibrary(context) : validateSkill(target);

  if (isJsonOutput()) setJsonResultData({ target, ...result });
  else printResult(target, result);

  if (!result.ok) process.exitCode = 1;
}

function validateLibrary(context) {
  const { data, errors, warnings } = validateCatalogData(readJson(context.skillsJsonPath));
  const houseCopies = data.skills.filter((skill) => skill.tier === 'house');
  for (const skill of houseCopies) {
    const dir = resolveCatalogSkillSourcePath(skill.name, { sourceContext: context, skill });
    const problems = validateSkill(dir).errors.map((problem) => `${skill.name}: ${problem}`);
    errors.push(...problems);
  }

  const docs = generatedDocsAreInSync(data, {
    context,
    readmeSource: fs.readFileSync(context.readmePath, 'utf8'),
    workAreasSource: fs.readFileSync(context.workAreasPath, 'utf8'),
  });
  if (!docs.readmeMatches || !docs.workAreasMatches) {
    warnings.push('README.md or WORK_AREAS.md is out of date. Run `npx ai-agent-skills build-docs`.');
  }
  return { ok: errors.length === 0, skillDir: null, summary: null, errors, warnings };
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Accepts a skill folder or any file directly inside one. */
function validateSkill(target) {
  const isFile = fs.existsSync(target) && fs.statSync(target).isFile();
  const skillDir = isFile ? path.dirname(target) : target;
  const skillMdPath = path.join(skillDir, 'SKILL.md');
  const unreadable = (reason) => ({ ok: false, skillDir, summary: null, errors: [reason], warnings: [] });

  if (!fs.existsSync(skillMdPath)) return unreadable('No SKILL.md found');
  const parsed = parseSkillMarkdown(fs.readFileSync(skillMdPath, 'utf8'));
  if (!parsed) return unreadable('Could not parse SKILL.md frontmatter');

  const summary = {
    name: String(parsed.frontmatter.name || '').trim(),
    description: String(parsed.frontmatter.description || '').trim(),
    totalSize: getDirectorySize(skillDir),
    skillMdSize: fs.statSync(skillMdPath).size,
  };
  const errors = findErrors(summary);
  const warnings = findWarnings(summary, parsed.content, path.basename(skillDir));
  return { ok: errors.length === 0, skillDir, summary, errors, warnings };
}

function findErrors({ name, description, totalSize, skillMdSize }) {
  const maxSize = `${(MAX_SKILL_SIZE / BYTES_PER_MB).toFixed(0)}MB`;
  const errors = [];

  if (!name) {
    errors.push('Missing required frontmatter field: name');
  } else {
    try {
      validateSkillName(name);
    } catch (cause) {
      errors.push(cause.message);
    }
  }

  if (!description) errors.push('Missing required frontmatter field: description');
  else if (description.length < 10) errors.push('Description is too short (minimum 10 characters)');

  if (skillMdSize > MAX_SKILL_SIZE) errors.push(`SKILL.md exceeds ${maxSize}`);
  if (totalSize > MAX_SKILL_SIZE) {
    errors.push(`Skill directory is ${(totalSize / BYTES_PER_MB).toFixed(1)}MB (max ${maxSize})`);
  }
  return errors;
}

function findWarnings({ name, description }, content, dirName) {
  const warnings = [];
  if (description.length > 500) warnings.push('Description is over 500 characters and may route poorly');
  if (content.length < 50) warnings.push('Very little content in SKILL.md');
  if (!content.includes('#')) warnings.push('No headings found; the skill could use more structure');
  if (name && dirName !== name) {
    warnings.push(`Directory name "${dirName}" does not match skill name "${name}"`);
  }
  return warnings;
}

function printResult(target, { skillDir, summary, errors, warnings }) {
  const { bold, dim, green, red, reset, yellow } = colors;

  log(`\n${bold}Validate ${skillDir ? 'Skill' : 'Library'}${reset}`);
  log(`${dim}${target}${reset}\n`);
  for (const message of errors) log(`  ${red}${bold}ERROR${reset} ${message}`);
  for (const message of warnings) log(`  ${yellow}${bold}WARN${reset}  ${message}`);
  if (errors.length === 0 && warnings.length === 0)
    log(`  ${green}${bold}PASS${reset} ${skillDir ? 'Skill' : 'Library'} is valid`);
  log('');

  if (!summary) return;
  log(`  ${bold}Name:${reset} ${summary.name || 'n/a'}`);
  log(`  ${bold}Description:${reset} ${summary.description || 'n/a'}`);
  log(`  ${bold}Size:${reset} ${(summary.totalSize / 1024).toFixed(1)}KB`);
  log(`  ${bold}Path:${reset} ${skillDir}`);
  log('');
}
