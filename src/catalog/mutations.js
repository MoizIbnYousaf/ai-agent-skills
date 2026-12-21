import fs from 'node:fs';

import { buildInstallSourceRef, buildRepoId, buildSourceUrl } from '../install/provenance.js';
import {
  findSkillByName,
  isKnownWorkArea,
  loadCatalogData,
  MIN_WHY_HERE_LENGTH,
  normalizeCatalogData,
  normalizeSkill,
  TRUST_LEVELS,
  validateCatalogData,
} from './data.js';
import { renderGeneratedDocs } from './docs.js';
import { formatWorkAreaTitle } from './skill.js';

const UNKNOWN_LICENSE = 'Not stated';

const CURATION_STALE_DAYS = 180;

const SUSPICIOUS_BRANCHES = ['general', 'misc', 'other', 'default', 'todo', 'test'];

export function currentIsoDay() {
  return new Date().toISOString().split('T')[0];
}

export function currentCatalogTimestamp() {
  return `${currentIsoDay()}T00:00:00Z`;
}

function toText(value) {
  return String(value || '').trim();
}

/** Accept a list, or one string with commas between the items. */
export function normalizeListInput(value) {
  const items = Array.isArray(value) ? value : toText(value).split(',');
  return items.map(toText).filter(Boolean);
}

function normalizeTrust(value) {
  const trust = toText(value) || 'listed';
  if (!TRUST_LEVELS.includes(trust)) {
    throw new Error(`Invalid trust "${trust}". Expected one of: ${TRUST_LEVELS.join(', ')}`);
  }
  return trust;
}

/** What is still missing before a skill can go on a shelf, as messages. */
export function ensureRequiredPlacement(fields, data) {
  const workArea = toText(fields.workArea);
  return [
    !workArea && 'workArea is required',
    workArea && !isKnownWorkArea(data, workArea) && `Invalid workArea "${fields.workArea}"`,
    !toText(fields.branch) && 'branch is required',
    toText(fields.whyHere).length < MIN_WHY_HERE_LENGTH &&
      `whyHere is required and must be at least ${MIN_WHY_HERE_LENGTH} characters`,
  ].filter(Boolean);
}

/** Check collection ids. A library of your own gets a new collection the first time it is named. */
export function ensureCollectionIdsExist(collectionIds, data, { mode } = {}) {
  const requested = normalizeListInput(collectionIds);
  if (mode === 'workspace') {
    const invalid = requested.find((id) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id));
    if (invalid) throw new Error(`Invalid collection "${invalid}". Use lowercase words with hyphens.`);
    return requested;
  }
  const known = new Set((data.collections || []).map((collection) => collection.id));
  const missing = requested.filter((id) => !known.has(id));
  if (missing.length > 0) {
    throw new Error(`Unknown collection${missing.length === 1 ? '' : 's'}: ${missing.join(', ')}`);
  }
  return requested;
}

/**
 * Combine where a skill comes from with what the curator wrote about it.
 * The order of the keys is the order they are saved in.
 */
function buildEntry(origin, fields, data) {
  const placementErrors = ensureRequiredPlacement(fields, data);
  if (placementErrors.length > 0) {
    throw new Error(placementErrors.join('; '));
  }

  const trust = normalizeTrust(fields.trust);
  const verified = Boolean(fields.verified) || trust === 'verified';
  const verifiedToday = verified ? currentIsoDay() : '';

  return {
    name: origin.name,
    description: toText(fields.description || origin.description),
    category: toText(fields.category || 'development'),
    workArea: toText(fields.workArea),
    branch: toText(fields.branch),
    author: origin.author,
    source: origin.source,
    license: origin.license,
    tier: origin.tier,
    distribution: origin.distribution,
    vendored: origin.tier === 'house',
    installSource: origin.installSource,
    requires: normalizeListInput(fields.requires),
    tags: normalizeListInput(fields.tags),
    featured: Boolean(fields.featured),
    verified,
    origin: origin.origin,
    trust,
    syncMode: origin.syncMode,
    sourceUrl: origin.sourceUrl,
    whyHere: toText(fields.whyHere),
    lastVerified: toText(fields.lastVerified) || verifiedToday,
    notes: toText(fields.notes),
    labels: normalizeListInput(fields.labels),
    addedDate: toText(fields.addedDate || currentIsoDay()),
    lastCurated: toText(fields.lastCurated || currentCatalogTimestamp()),
  };
}

/** An entry for a skill that stays in its own GitHub repository. */
export function buildUpstreamCatalogEntry({ source, parsed, discoveredSkill, fields, existingCatalog }) {
  const { name, description, relativeDir, frontmatter } = discoveredSkill;
  const origin = {
    name,
    description,
    author: frontmatter?.author || parsed.owner || 'unknown',
    source: buildRepoId(parsed) || toText(source),
    license: frontmatter?.license || UNKNOWN_LICENSE,
    tier: 'upstream',
    distribution: 'live',
    installSource: buildInstallSourceRef(parsed, relativeDir),
    origin: 'curated',
    syncMode: 'live',
    sourceUrl: buildSourceUrl(parsed, relativeDir),
  };
  return normalizeSkill(buildEntry(origin, fields, existingCatalog));
}

/** An entry for a skill whose files are copied into this library. */
export function buildHouseCatalogEntry(fields, data) {
  const origin = {
    name: fields.name,
    author: toText(fields.author || 'unknown'),
    source: toText(fields.source),
    license: toText(fields.license || UNKNOWN_LICENSE),
    tier: 'house',
    distribution: 'bundled',
    installSource: '',
    origin: toText(fields.origin || 'curated'),
    syncMode: toText(fields.syncMode || 'snapshot'),
    sourceUrl: toText(fields.sourceUrl),
  };
  return normalizeSkill({
    ...buildEntry(origin, fields, data),
    path: toText(fields.path || `skills/${fields.name}`),
  });
}

function editCollections(collections, collectionIds, editSkills) {
  return (collections || []).map((collection) =>
    collectionIds.includes(collection.id)
      ? { ...collection, skills: editSkills(collection.skills || []) }
      : collection,
  );
}

export function addSkillToCollections(collections, skillName, collectionIds) {
  const known = collections || [];
  const created = collectionIds
    .filter((id) => !known.some((collection) => collection.id === id))
    .map((id) => ({ id, title: formatWorkAreaTitle(id), description: '', skills: [] }));
  return editCollections([...known, ...created], collectionIds, (skills) =>
    skills.includes(skillName) ? skills : [...skills, skillName],
  );
}

function removeSkillFromCollections(collections, skillName, collectionIds) {
  return editCollections(collections, collectionIds, (skills) => skills.filter((name) => name !== skillName));
}

function requireText(field, value) {
  const text = toText(value);
  if (!text) throw new Error(`${field} cannot be blank`);
  return text;
}

/** How each field a curator can edit is read and checked. */
const CURATED_FIELDS = {
  workArea(value, data) {
    const workArea = requireText('workArea', value);
    if (!isKnownWorkArea(data, workArea)) throw new Error(`Invalid workArea "${workArea}"`);
    return workArea;
  },
  branch: (value) => requireText('branch', value),
  description: (value) => requireText('description', value),
  whyHere(value) {
    const whyHere = toText(value);
    if (whyHere.length < MIN_WHY_HERE_LENGTH) {
      throw new Error(`whyHere must be at least ${MIN_WHY_HERE_LENGTH} characters`);
    }
    return whyHere;
  },
  notes: toText,
  tags: normalizeListInput,
  labels: normalizeListInput,
  featured: Boolean,
  trust: normalizeTrust,
  category: (value) => requireText('category', value),
};

export function applyCurateChanges(skill, changes, data) {
  const next = { ...skill };

  for (const [field, read] of Object.entries(CURATED_FIELDS)) {
    if (changes[field] !== undefined) next[field] = read(changes[field], data);
  }

  if (changes.clearVerified) {
    next.lastVerified = '';
    if (next.trust === 'verified') next.trust = 'reviewed';
  } else if (changes.lastVerified !== undefined) {
    next.lastVerified = toText(changes.lastVerified);
    next.trust = 'verified';
  }
  if (next.trust === 'verified' && !next.lastVerified) {
    next.lastVerified = currentIsoDay();
  }

  next.verified = next.trust === 'verified';
  next.lastCurated = currentCatalogTimestamp();
  return normalizeSkill(next);
}

/** Check the catalog, then save it together with the docs generated from it. */
export function commitCatalogData(rawData, context, { preserveWorkAreas = false } = {}) {
  const { data, errors } = validateCatalogData(normalizeCatalogData(rawData));
  if (errors.length > 0) {
    throw new Error(errors.join('; '));
  }

  const docs = renderGeneratedDocs(data, { context });
  writeTogether([
    [context.skillsJsonPath, `${JSON.stringify(data, null, 2)}\n`],
    [context.readmePath, docs.readme],
    ...(preserveWorkAreas ? [] : [[context.workAreasPath, docs.workAreas]]),
  ]);
  return data;
}

/** Write every file, or put back the ones already written when one fails. */
function writeTogether(files) {
  const originals = [];
  try {
    for (const [file, content] of files) {
      const original = fs.existsSync(file) ? fs.readFileSync(file) : null;
      fs.writeFileSync(file, content);
      originals.push([file, original]);
    }
  } catch (cause) {
    for (const [file, original] of originals) {
      if (original) fs.writeFileSync(file, original);
      else fs.rmSync(file);
    }
    throw cause;
  }
}

function commitChanges(data, changes, context) {
  return commitCatalogData({ ...data, updated: currentCatalogTimestamp(), ...changes }, context);
}

function addEntry(skillName, requestedCollections, createEntry, context) {
  const data = loadCatalogData(context);
  if (findSkillByName(data, skillName)) {
    throw new Error(`Skill "${skillName}" already exists in the catalog`);
  }

  const collectionIds = ensureCollectionIdsExist(requestedCollections, data, context);
  const entry = createEntry(data);
  return commitChanges(
    data,
    {
      skills: [...data.skills, entry],
      collections: addSkillToCollections(data.collections, skillName, collectionIds),
    },
    context,
  );
}

export function addUpstreamSkillFromDiscovery(discovery, context) {
  return addEntry(
    discovery.discoveredSkill.name,
    discovery.fields.collections,
    (existingCatalog) => buildUpstreamCatalogEntry({ ...discovery, existingCatalog }),
    context,
  );
}

/** Save an entry made by `buildHouseCatalogEntry`. */
export function addHouseSkillEntry(entry, collectionIds, context) {
  return addEntry(entry.name, collectionIds, () => entry, context);
}

function requireSkill(data, skillName) {
  const skill = findSkillByName(data, skillName);
  if (!skill) {
    throw new Error(`Skill "${skillName}" not found in catalog`);
  }
  return skill;
}

export function curateSkill(skillName, changes, context) {
  const data = loadCatalogData(context);
  const target = requireSkill(data, skillName);
  const idsToAdd = ensureCollectionIdsExist(changes.collectionsAdd, data, context);
  const idsToRemove = ensureCollectionIdsExist(changes.collectionsRemove, data);

  const curated = applyCurateChanges(target, changes, data);
  const withSkill = addSkillToCollections(data.collections, skillName, idsToAdd);
  return commitChanges(
    data,
    {
      skills: data.skills.map((skill) => (skill === target ? curated : skill)),
      collections: removeSkillFromCollections(withSkill, skillName, idsToRemove),
    },
    context,
  );
}

export function removeSkillFromCatalog(skillName, context) {
  const data = loadCatalogData(context);
  requireSkill(data, skillName);
  const everyCollectionId = (data.collections || []).map((collection) => collection.id);
  return commitChanges(
    data,
    {
      skills: data.skills.filter((skill) => skill.name !== skillName),
      collections: removeSkillFromCollections(data.collections, skillName, everyCollectionId),
    },
    context,
  );
}

/** A branch that says nothing: a catch-all word, or a repeat of the shelf or the skill itself. */
function isSuspiciousBranch(skill) {
  const [branch, workArea, name] = [skill.branch, skill.workArea, skill.name].map((value) =>
    toText(value).toLowerCase(),
  );
  return branch !== '' && [...SUSPICIOUS_BRANCHES, workArea, name].includes(branch);
}

function getReviewReasons(skill, { collected, staleBefore }) {
  return [
    skill.trust === 'listed' && 'listed trust',
    !skill.tags?.length && 'missing tags',
    !skill.labels.length && 'missing labels',
    !collected.has(skill.name) && 'not in any collection',
    !skill.lastCurated && 'never curated',
    skill.lastCurated && new Date(skill.lastCurated) < staleBefore && 'stale curation',
    isSuspiciousBranch(skill) && 'suspicious branch',
  ].filter(Boolean);
}

/** The skills a curator should look at, with the most reasons first. */
export function buildReviewQueue(data) {
  const staleBefore = new Date();
  staleBefore.setUTCDate(staleBefore.getUTCDate() - CURATION_STALE_DAYS);
  const collected = new Set((data.collections || []).flatMap((collection) => collection.skills || []));

  return data.skills
    .map((skill) => ({ skill, reasons: getReviewReasons(skill, { collected, staleBefore }) }))
    .filter(({ reasons }) => reasons.length > 0)
    .sort(
      (left, right) =>
        right.reasons.length - left.reasons.length || left.skill.name.localeCompare(right.skill.name),
    );
}
