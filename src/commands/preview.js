import fs from 'node:fs';
import path from 'node:path';

import { findSkillByName } from '../catalog/data.js';
import { resolveCatalogSkillSourcePath, shouldTreatCatalogSkillAsHouse } from '../catalog/paths.js';
import { getActiveLibraryContext, loadSkillsJson } from '../library/active.js';
import { sanitizeSkillContent } from '../security/content.js';
import { validateSkillName } from '../security/input.js';
import { colors } from '../ui/colors.js';
import { applyTopLevelFieldMask } from '../ui/fields.js';
import { error, isJsonOutput, log, setJsonResultData, warn } from '../ui/output.js';
import { emitReadError } from './read-json.js';

export function showPreview(skillName, options = {}) {
  const skill = findSkillByName(loadSkillsJson(), skillName);
  const skillPath = findLocalSkillFile(skillName, skill);

  if (skillPath) showLocalPreview(skillName, skillPath, options.fields);
  else if (skill?.tier === 'upstream') showUpstreamPreview(skill, options.fields);
  else reportMissingSkill(skillName);
}

function findLocalSkillFile(skillName, skill) {
  try {
    validateSkillName(skillName);
  } catch {
    return null;
  }

  const sourceContext = getActiveLibraryContext();
  const isCatalogedHouse = skill && shouldTreatCatalogSkillAsHouse(skill, sourceContext);
  const skillDir = isCatalogedHouse
    ? resolveCatalogSkillSourcePath(skillName, { sourceContext, skill })
    : path.join(sourceContext.skillsDir, skillName);
  const skillPath = path.join(skillDir, 'SKILL.md');
  return fs.existsSync(skillPath) ? skillPath : null;
}

function showLocalPreview(skillName, skillPath, fields) {
  const { content, sanitized } = sanitizeSkillContent(fs.readFileSync(skillPath, 'utf8'));

  if (isJsonOutput()) {
    const preview = { name: skillName, sourceType: 'house', path: skillPath, content, sanitized };
    setJsonResultData(applyTopLevelFieldMask(preview, fields));
    return;
  }
  printHeading(skillName, sanitized);
  log(content);
}

/** Upstream skills have no local SKILL.md, so the catalog entry stands in for it. */
function showUpstreamPreview({ name, installSource, ...skill }, fields) {
  const description = sanitizeSkillContent(skill.description);
  const whyHere = sanitizeSkillContent(skill.whyHere);
  const sanitized = description.sanitized || whyHere.sanitized;

  if (isJsonOutput()) {
    const preview = {
      name,
      sourceType: 'upstream',
      description: description.content,
      whyHere: whyHere.content,
      installSource,
      content: null,
      sanitized,
    };
    setJsonResultData(applyTopLevelFieldMask(preview, fields));
    return;
  }
  printHeading(name, sanitized);
  log(description.content);
  if (whyHere.content) log(`\n${colors.dim}${whyHere.content}${colors.reset}`);
  log(`\n${colors.dim}Cataloged upstream skill. Install pulls live from: ${installSource}${colors.reset}`);
}

function printHeading(skillName, sanitized) {
  log(`\n${colors.bold}Preview:${colors.reset} ${skillName}\n`);
  if (sanitized) warn('Preview content was sanitized to remove suspicious instructions.');
}

function reportMissingSkill(skillName) {
  const message = `Skill "${skillName}" not found.`;
  if (isJsonOutput()) {
    emitReadError('preview', { name: skillName }, { code: 'SKILL', message });
    return;
  }
  error(message);
  process.exitCode = 1;
}
