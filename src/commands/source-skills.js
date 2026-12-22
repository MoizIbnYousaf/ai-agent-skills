import { findDiscoveredSkill } from '../sources/discover.js';
import { sanitizeGitUrl } from '../sources/parse.js';
import { colors } from '../ui/colors.js';
import { error, log } from '../ui/output.js';

/** Print what a source offers, for `--list`. A skill's optional `note` appears beside its name. */
export function printSourceSkills(source, skills) {
  log(
    `\n${colors.bold}Available skills in ${sanitizeGitUrl(source)}${colors.reset} (${skills.length} found)\n`,
  );
  for (const { name, description, note } of skills) {
    log(`  ${colors.green}${name}${colors.reset}${note ? ` ${colors.dim}(${note})${colors.reset}` : ''}`);
    if (description) log(`    ${colors.dim}${description}${colors.reset}`);
  }
  log('');
}

/** Find the skill named by `--skill`. When there is none, report what the source does have. */
export function selectSourceSkill(skills, name) {
  const skill = findDiscoveredSkill(skills, name);
  if (!skill) {
    error(`Skill "${name}" not found. Available:`);
    for (const available of skills) log(`  ${colors.green}${available.name}${colors.reset}`);
    process.exitCode = 1;
  }
  return skill;
}
