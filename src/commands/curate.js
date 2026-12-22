import fs from 'node:fs';

import { findSkillByName, loadCatalogData } from '../catalog/data.js';
import {
  applyCurateChanges,
  buildReviewQueue,
  curateSkill,
  normalizeListInput,
  removeSkillFromCatalog,
} from '../catalog/mutations.js';
import { resolveCatalogSkillSourcePath } from '../catalog/paths.js';
import { formatWorkAreaTitle } from '../catalog/skill.js';
import { requireEditableLibraryContext } from '../library/active.js';
import { colors } from '../ui/colors.js';
import { emitDryRunResult, error, log, success } from '../ui/output.js';
import { buildCollectionAction, formatPlacement } from './catalog-entry.js';

export function runCurateCommand(skillName, parsed) {
  const context = requireEditableLibraryContext('curate');
  if (!context) return false;

  if (!skillName) {
    error('Please specify a skill name or "review".');
    log('Usage: npx ai-agent-skills curate <skill-name> [flags]');
    log('       npx ai-agent-skills curate review');
    process.exitCode = 1;
    return false;
  }

  if (skillName === 'review') return showReviewQueue(context);
  if (parsed.remove) return removeSkill(skillName, parsed, context);
  return editSkill(skillName, parsed, context);
}

function showReviewQueue(context) {
  log(`\n${colors.bold}Needs Review${colors.reset}\n`);
  log(formatReviewQueue(buildReviewQueue(loadCatalogData(context))));
  log('');
  return true;
}

/** One block per reason, the most common reason first. */
function formatReviewQueue(queue) {
  if (queue.length === 0) return `${colors.green}Review queue is empty.${colors.reset}`;

  const skillsByReason = new Map();
  for (const { skill, reasons } of queue) {
    for (const reason of reasons) {
      if (!skillsByReason.has(reason)) skillsByReason.set(reason, []);
      skillsByReason.get(reason).push(skill);
    }
  }

  return [...skillsByReason]
    .sort(([reasonA, a], [reasonB, b]) => b.length - a.length || reasonA.localeCompare(reasonB))
    .map(([reason, skills]) => {
      const lines = skills.sort((a, b) => a.name.localeCompare(b.name)).map(formatReviewLine);
      return [`${colors.bold}${reason}${colors.reset}`, ...lines].join('\n');
    })
    .join('\n\n');
}

function formatReviewLine(skill) {
  const placement = [formatWorkAreaTitle(skill.workArea), skill.branch].filter(Boolean).join(' / ');
  return `  ${colors.green}${skill.name}${colors.reset} ${colors.dim}(${placement})${colors.reset}`;
}

function removeSkill(skillName, { yes, dryRun }, context) {
  if (!yes) throw new Error('Removing a skill from the library requires --yes.');

  const skill = requireSkill(loadCatalogData(context), skillName);
  const isHouseCopy = skill.tier === 'house';

  if (dryRun) {
    const action = {
      type: 'remove-skill',
      target: `Remove ${skillName} from the library`,
      detail: isHouseCopy ? 'Also delete house-copy files from skills/' : 'Catalog metadata only',
    };
    emitDryRunResult('curate', [action], { command: 'curate', skillName, remove: true });
    return true;
  }

  removeSkillFromCatalog(skillName, context);
  if (isHouseCopy) {
    const skillDir = resolveCatalogSkillSourcePath(skillName, { sourceContext: context, skill });
    fs.rmSync(skillDir, { recursive: true, force: true });
  }
  success(`Removed ${skillName} from the library`);
  return true;
}

function editSkill(skillName, parsed, context) {
  const changes = getRequestedChanges(parsed);
  if (Object.keys(changes).length === 0) {
    error('No curator edits specified.');
    log(
      'Use flags like --area, --branch, --category, --why, --notes, --tags, --labels, --collection, --remove-from-collection, --trust, --feature, or --remove --yes.',
    );
    process.exitCode = 1;
    return false;
  }

  if (parsed.dryRun) {
    previewEdit(skillName, changes, loadCatalogData(context));
    return true;
  }

  curateSkill(skillName, changes, context);
  success(`Updated ${skillName}`);
  return true;
}

function getRequestedChanges(parsed) {
  const changes = {
    workArea: parsed.workArea,
    branch: parsed.branch,
    category: parsed.category,
    description: parsed.description,
    whyHere: parsed.why,
    notes: parsed.notes,
    tags: parsed.tags,
    labels: parsed.labels,
    trust: parsed.trust,
    featured: parsed.featured,
    lastVerified: parsed.lastVerified,
    clearVerified: parsed.clearVerified || null,
    collectionsAdd: parsed.collection,
    collectionsRemove: parsed.collectionRemove,
  };
  return Object.fromEntries(
    Object.entries(changes).filter(([, value]) => value !== null && value !== undefined),
  );
}

function previewEdit(skillName, changes, catalog) {
  const skill = applyCurateChanges(requireSkill(catalog, skillName), changes, catalog);
  const actions = [{ type: 'update-skill', target: `Update ${skillName}`, detail: formatPlacement(skill) }];
  if (changes.collectionsAdd) {
    actions.push(buildCollectionAction(skillName, normalizeListInput(changes.collectionsAdd)));
  }
  if (changes.collectionsRemove) {
    actions.push({
      type: 'collection-removal',
      target: `Remove ${skillName} from collections`,
      detail: normalizeListInput(changes.collectionsRemove).join(', '),
    });
  }
  emitDryRunResult('curate', actions, { command: 'curate', skill, changes });
}

function requireSkill(catalog, skillName) {
  const skill = findSkillByName(catalog, skillName);
  if (!skill) throw new Error(`Skill "${skillName}" not found in catalog.`);
  return skill;
}
