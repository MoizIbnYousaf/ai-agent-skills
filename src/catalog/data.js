import fs from 'node:fs';

import { getBundledLibraryContext } from '../library/context.js';
import { buildDependencyGraph, normalizeRequires } from './dependencies.js';

export const TRUST_LEVELS = ['listed', 'reviewed', 'verified'];

export const MIN_WHY_HERE_LENGTH = 20;

const ALLOWED_VALUES = {
  category: ['development', 'document', 'creative', 'business', 'productivity'],
  origin: ['authored', 'curated', 'adapted'],
  trust: TRUST_LEVELS,
  syncMode: ['authored', 'mirror', 'snapshot', 'adapted', 'live'],
};

const REQUIRED_FIELDS = [
  'name',
  'description',
  'category',
  'workArea',
  'branch',
  'author',
  'license',
  'source',
  'origin',
  'trust',
  'syncMode',
];

const SKILL_NAME_PATTERN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

const TRIGGER_WORDS = /\b(when|use |trigger|if |before|after|during|whenever|upon|while)\b/;

export function getCatalogSkillNameValidationError(name) {
  const value = String(name || '').trim();
  if (!value) return 'Skill name is required';
  return SKILL_NAME_PATTERN.test(value) ? null : `Invalid name format: ${value}`;
}

export function getTier(skill) {
  if (skill.tier === 'house' || skill.tier === 'upstream') return skill.tier;
  return skill.vendored === false ? 'upstream' : 'house';
}

export function getDistribution(skill) {
  if (skill.distribution === 'bundled' || skill.distribution === 'live') return skill.distribution;
  return getTier(skill) === 'house' ? 'bundled' : 'live';
}

export function normalizeSkill(skill) {
  const tier = getTier(skill);
  const vendored = tier === 'house';
  const installSource = skill.installSource || (!vendored && skill.source) || '';

  return {
    ...skill,
    tier,
    vendored,
    distribution: getDistribution(skill),
    installSource: String(installSource).trim(),
    featured: Boolean(skill.featured),
    verified: Boolean(skill.verified),
    notes: typeof skill.notes === 'string' ? skill.notes : '',
    labels: Array.isArray(skill.labels) ? skill.labels : [],
    requires: normalizeRequires(skill.requires),
    whyHere: typeof skill.whyHere === 'string' ? skill.whyHere : '',
    path: typeof skill.path === 'string' ? skill.path : vendored ? `skills/${skill.name}` : '',
  };
}

export function normalizeCatalogData(data) {
  const skills = Array.isArray(data.skills) ? data.skills.map(normalizeSkill) : [];
  return { ...data, total: skills.length, skills };
}

export function loadCatalogData(context = getBundledLibraryContext()) {
  return normalizeCatalogData(JSON.parse(fs.readFileSync(context.skillsJsonPath, 'utf8')));
}

export function findSkillByName(data, skillName) {
  return data.skills.find((skill) => skill.name === skillName) || null;
}

export function getCatalogCounts({ skills }) {
  const house = skills.filter((skill) => skill.tier === 'house').length;
  return { total: skills.length, house, upstream: skills.length - house };
}

/** True when the id names a shelf, or when the library has no shelves to check against. */
export function isKnownWorkArea(data, workAreaId) {
  const workAreas = data.workAreas || [];
  return workAreas.length === 0 || workAreas.some((area) => area.id === workAreaId);
}

function hasThinWhyHere(skill) {
  return skill.whyHere.trim().length < MIN_WHY_HERE_LENGTH;
}

function needsWhyHere(skill) {
  return skill.tier === 'house' || skill.featured;
}

/** The first name listed twice. Normalizing removes repeats, so this needs the list as it was written. */
function findRepeatedDependency(rawRequires) {
  if (!Array.isArray(rawRequires)) return undefined;
  const names = rawRequires.map((name) => String(name || '').trim());
  return names.find((name, index) => name && names.indexOf(name) < index);
}

function findSkillErrors(skill, { data, isDuplicate, rawRequires }) {
  const { name, sourceUrl } = skill;
  const isUpstream = skill.tier === 'upstream';
  const repeatedDependency = findRepeatedDependency(rawRequires);

  return [
    ...REQUIRED_FIELDS.filter((field) => !skill[field]).map(
      (field) => `${name || '(unnamed)'} missing ${field}`,
    ),
    ...Object.keys(ALLOWED_VALUES)
      .filter((field) => !ALLOWED_VALUES[field].includes(skill[field]))
      .map((field) => `Invalid ${field} "${skill[field]}" for ${name}`),
    skill.workArea &&
      !isKnownWorkArea(data, skill.workArea) &&
      `Invalid workArea "${skill.workArea}" for ${name}`,
    isDuplicate && `Duplicate skill name: ${name}`,
    getCatalogSkillNameValidationError(name),
    sourceUrl && !sourceUrl.startsWith('https://github.com/') && `Invalid sourceUrl for ${name}`,
    isUpstream && !sourceUrl && `Upstream skill "${name}" missing sourceUrl`,
    isUpstream && !skill.installSource && `Upstream skill "${name}" missing installSource`,
    needsWhyHere(skill) && hasThinWhyHere(skill) && `whyHere is required and too thin for ${name}`,
    repeatedDependency && `Skill "${name}" has duplicate dependency "${repeatedDependency}"`,
  ].filter(Boolean);
}

function findSkillWarnings(skill) {
  const { name, description } = skill;
  // Upstream authors write their own descriptions, so only house copies are held to this.
  const lacksTrigger =
    skill.tier === 'house' && description && !TRIGGER_WORDS.test(description.toLowerCase());

  return [
    skill.verified && !skill.lastVerified && `Verified skill ${name} has no lastVerified date`,
    skill.whyHere && !needsWhyHere(skill) && hasThinWhyHere(skill) && `whyHere is thin for ${name}`,
    lacksTrigger &&
      `${name}: description reads like a summary, not a trigger condition. Consider starting with "Use when..." or similar action-oriented language.`,
  ].filter(Boolean);
}

export function validateCatalogData(rawData) {
  const data = normalizeCatalogData(rawData);
  const rawSkills = Array.isArray(rawData.skills) ? rawData.skills : [];
  const rawRequires = new Map(
    rawSkills.filter((skill) => skill.name).map((skill) => [skill.name, skill.requires]),
  );
  const errors = [];
  const warnings = [];
  const seen = new Set();

  for (const skill of data.skills) {
    errors.push(
      ...findSkillErrors(skill, {
        data,
        isDuplicate: seen.has(skill.name),
        rawRequires: rawRequires.get(skill.name),
      }),
    );
    warnings.push(...findSkillWarnings(skill));
    seen.add(skill.name);
  }

  errors.push(...buildDependencyGraph(data).errors);

  if (rawData.total !== data.total) {
    errors.push(`skills.json "total" is ${rawData.total} but actual count is ${data.total}`);
  }

  return { data, errors, warnings };
}
