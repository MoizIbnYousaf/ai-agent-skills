import { colors } from '../ui/colors.js';
import { log } from '../ui/output.js';
import { findSkillByName } from './data.js';

const LEGACY_COLLECTION_ALIASES = {
  'web-product': {
    targetId: 'build-apps',
    message: 'Collection "web-product" now maps to "build-apps".',
  },
  'mobile-expo': {
    targetId: 'build-apps',
    message:
      'Collection "mobile-expo" now maps to "build-apps". Use tags like "expo" when you want the mobile slice.',
  },
  'backend-systems': {
    targetId: 'build-systems',
    message: 'Collection "backend-systems" now maps to "build-systems".',
  },
  'quality-workflows': {
    targetId: 'test-and-debug',
    message: 'Collection "quality-workflows" now maps to "test-and-debug".',
  },
  'docs-files': {
    targetId: 'docs-and-research',
    message: 'Collection "docs-files" now maps to "docs-and-research".',
  },
  'business-research': {
    targetId: null,
    message:
      'Collection "business-research" is no longer a top-level collection. Use search or tags for those skills.',
  },
  'creative-media': {
    targetId: null,
    message:
      'Collection "creative-media" is no longer a top-level collection. Use search or tags for those skills.',
  },
};

export function getCollections(data) {
  return Array.isArray(data.collections) ? data.collections : [];
}

function getCollection(data, collectionId) {
  return getCollections(data).find((collection) => collection.id === collectionId) || null;
}

const NOT_FOUND = { collection: null, message: null, unknown: false, retired: false };

/** Find a collection by its id or by the id it had in an older release. */
export function resolveCollection(data, collectionId) {
  if (!collectionId) return NOT_FOUND;

  const exact = getCollection(data, collectionId);
  if (exact) return { ...NOT_FOUND, collection: exact };

  const alias = LEGACY_COLLECTION_ALIASES[collectionId];
  if (!alias) return { ...NOT_FOUND, message: `Unknown collection "${collectionId}"`, unknown: true };
  if (!alias.targetId) return { ...NOT_FOUND, message: alias.message, retired: true };

  const target = getCollection(data, alias.targetId);
  if (target) return { ...NOT_FOUND, collection: target, message: alias.message };
  return {
    ...NOT_FOUND,
    message: `Collection "${collectionId}" now maps to "${alias.targetId}", but that collection is missing from skills.json.`,
    unknown: true,
  };
}

export function getCollectionsForSkill(data, skillName) {
  return getCollections(data).filter((collection) => collection.skills?.includes(skillName));
}

export function getCollectionBadgeText(data, skill) {
  const titles = getCollectionsForSkill(data, skill.name).map((collection) => collection.title);
  return titles.slice(0, 2).join(', ') || null;
}

export function getCollectionStartHere(collection) {
  return (collection?.skills || []).slice(0, 3);
}

/** Keep the skills in a collection, in the collection's own order. Without an id, keep them all. */
export function filterSkillsByCollection(data, skills, collectionId) {
  if (!collectionId) return { ...NOT_FOUND, skills };

  const resolution = resolveCollection(data, collectionId);
  if (!resolution.collection) return { ...resolution, skills: null };

  const order = new Map(resolution.collection.skills.map((name, index) => [name, index]));
  return {
    ...resolution,
    skills: skills
      .filter((skill) => order.has(skill.name))
      .sort((left, right) => order.get(left.name) - order.get(right.name)),
  };
}

export function printCollectionSuggestions(data) {
  const collections = getCollections(data);
  if (collections.length === 0) return;

  log(`\n${colors.dim}Available collections:${colors.reset}`);
  for (const collection of collections) {
    log(`  ${colors.cyan}${collection.id}${colors.reset} - ${collection.title}`);
  }
}

export function getCollectionSkillsInOrder(data, collection) {
  return (collection.skills || []).map((skillName) => findSkillByName(data, skillName)).filter(Boolean);
}
