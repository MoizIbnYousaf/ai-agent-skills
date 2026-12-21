import { formatWorkAreaTitle } from '../catalog/skill.js';
import { emitDryRunResult } from '../ui/output.js';

/** The fields a curator decides, taken from the command's options and then from the skill itself. */
export function getEditorialFields(options, skill) {
  return {
    description: options.description || skill.description,
    category: options.category || 'development',
    workArea: options.area || '',
    branch: options.branch || '',
    whyHere: options.whyHere || '',
    tags: options.tags || '',
    labels: options.labels || '',
    notes: options.notes || '',
    trust: options.trust || 'listed',
    collections: options.collections || '',
    featured: Boolean(options.featured),
    lastVerified: options.lastVerified || undefined,
  };
}

export function formatPlacement({ workArea, branch }) {
  return `${formatWorkAreaTitle(workArea)} / ${branch}`;
}

export function buildCollectionAction(skillName, collectionIds) {
  return {
    type: 'collection-membership',
    target: `Add ${skillName} to collections`,
    detail: collectionIds.join(', '),
  };
}

export function emitNewEntryDryRun(command, summary, entry, collectionIds) {
  const actions = [{ type: 'catalog-entry', target: summary, detail: formatPlacement(entry) }];
  if (collectionIds.length > 0) actions.push(buildCollectionAction(entry.name, collectionIds));
  emitDryRunResult(command, actions, { command, entry, collections: collectionIds });
}
