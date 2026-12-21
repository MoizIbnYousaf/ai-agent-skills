import { getCollectionsForSkill } from '../catalog/collections.js';
import { findSkillByName } from '../catalog/data.js';
import { buildDependencyGraph } from '../catalog/dependencies.js';
import { formatWorkAreaTitle, getSyncMode, serializeSkillForJson } from '../catalog/skill.js';
import { buildInstallStateIndex } from '../install/state.js';
import { loadSkillsJson } from '../library/active.js';
import { sanitizeSkillContent } from '../security/content.js';
import { getSiblingRecommendations } from '../catalog/curation.js';
import { getGitHubInstallSpec } from '../catalog/install-commands.js';
import { colors } from '../ui/colors.js';
import { parseFieldMask, selectObjectFields } from '../ui/fields.js';
import { error, isJsonOutput, log, setJsonResultData } from '../ui/output.js';
import { emitReadError } from './read-json.js';

export function showInfo(skillName, options = {}) {
  const data = loadSkillsJson();
  const skill = findSkillByName(data, skillName);
  if (!skill) {
    reportMissingSkill(data, skillName);
    return;
  }

  const details = collectDetails(data, skill);
  if (!isJsonOutput()) {
    printDetails(skill, details);
    return;
  }
  const fields = parseFieldMask(options.fields);
  setJsonResultData(fields ? maskDetails(details, fields) : details);
}

function reportMissingSkill(data, skillName) {
  const message = `Skill "${skillName}" not found.`;
  const suggestions = data.skills
    .map(({ name }) => name)
    .filter((name) => name.includes(skillName) || skillName.includes(name))
    .slice(0, 3);
  const hint = suggestions.length > 0 ? `Did you mean: ${suggestions.join(', ')}?` : null;

  if (isJsonOutput()) {
    emitReadError('info', { name: skillName, suggestions }, { code: 'SKILL', message, hint });
    return;
  }
  error(message);
  process.exitCode = 1;
  if (hint) log(`\n${colors.dim}${hint}${colors.reset}`);
}

function collectDetails(data, skill) {
  const { requiresMap, requiredByMap } = buildDependencyGraph(data);
  const install = `npx ai-agent-skills install ${skill.name}`;
  const upstreamInstall = getGitHubInstallSpec(skill, 'cursor');

  return {
    name: skill.name,
    description: sanitizeSkillContent(skill.description).content,
    skill: {
      ...serializeSkillForJson(data, skill, buildInstallStateIndex()),
      sourceUrl: skill.sourceUrl || null,
      syncMode: getSyncMode(skill),
      author: skill.author || null,
      license: skill.license || null,
      labels: skill.labels,
      notes: sanitizeSkillContent(skill.notes).content,
      lastVerified: skill.lastVerified || null,
      lastUpdated: skill.lastUpdated || null,
    },
    collections: getCollectionsForSkill(data, skill.name).map(({ id, title }) => ({ id, title })),
    dependencies: {
      dependsOn: requiresMap.get(skill.name),
      usedBy: requiredByMap.get(skill.name),
    },
    neighboringShelfPicks: getSiblingRecommendations(data, skill, 3).map(({ name }) => name),
    installCommands: [
      install,
      `${install} --agent cursor`,
      `${install} --dry-run`,
      ...(upstreamInstall ? [upstreamInstall.command] : []),
    ],
  };
}

/** A field can name a top-level section or a property of the skill itself. */
function maskDetails({ skill, ...sections }, fields) {
  const skillFields = fields.filter((field) => !Object.hasOwn(sections, field));
  const maskedSkill = selectObjectFields(skill, skillFields);
  return {
    ...selectObjectFields(sections, fields),
    ...(Object.keys(maskedSkill).length > 0 ? { skill: maskedSkill } : {}),
    fields,
  };
}

function printDetails(skill, details) {
  const { bold, dim, reset } = colors;
  const { dependsOn, usedBy } = details.dependencies;
  const collections = details.collections.map(({ id, title }) => `${title} [${id}]`);
  const featured = skill.featured ? ` ${colors.yellow}(featured)${reset}` : '';
  const verified = skill.verified ? ` ${colors.green}(verified)${reset}` : '';

  log(`
${bold}${skill.name}${reset}${featured}${verified}

${dim}${details.description}${reset}

${bold}Why Here:${reset}
  ${details.skill.whyHere || 'This skill still earns a place in the library.'}

${bold}Provenance:${reset}
${formatOrigin(details.skill)}
  Collections: ${joinNames(collections)}
  Depends On: ${joinNames(dependsOn)}
  Used By: ${joinNames(usedBy)}
  Source: ${skill.source || 'local library'}
${skill.sourceUrl ? `  Source URL: ${skill.sourceUrl}\n` : ''}

${bold}Catalog Notes:${reset}
  Category: ${skill.category}
  Tags: ${joinNames(details.skill.tags)}
  Author: ${skill.author}
  License: ${skill.license}
${formatOptionalNotes(details.skill)}${bold}Neighboring Shelf Picks:${reset}
  ${joinNames(details.neighboringShelfPicks)}

${bold}Install:${reset}
${details.installCommands.map((command) => `  ${command}\n`).join('')}`);
}

function formatOrigin(skill) {
  const shelf = skill.workArea ? formatWorkAreaTitle(skill.workArea) : 'n/a';
  const distribution =
    skill.distribution === 'bundled'
      ? 'Bundled with this library'
      : `Live install from ${skill.installSource || skill.source}`;

  return `  Shelf: ${shelf} / ${skill.branch || 'n/a'}
  Tier: ${skill.tier === 'house' ? 'House copy' : 'Cataloged upstream'}
  Distribution: ${distribution}
  Trust: ${skill.trust} · Origin: ${skill.origin}
  Sync Mode: ${skill.syncMode}
  Install Status: ${skill.installState || 'not installed in the standard scopes'}`;
}

function formatOptionalNotes({ lastVerified, lastUpdated, labels, notes }) {
  const { bold, reset } = colors;
  return [
    lastVerified && `${bold}Last Verified:${reset} ${lastVerified}\n`,
    lastUpdated && `${bold}Updated:${reset}     ${lastUpdated}\n`,
    labels.length > 0 && `${bold}Labels:${reset}      ${labels.join(', ')}\n`,
    notes && `${bold}Notes:${reset}       ${notes}\n`,
  ]
    .filter(Boolean)
    .join('');
}

function joinNames(names) {
  return names.join(', ') || 'none';
}
