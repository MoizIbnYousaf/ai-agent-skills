import { getInstallState } from '../install/state.js';
import { sanitizeSkillContent } from '../security/content.js';
import { colors } from '../ui/colors.js';
import { getCollectionsForSkill } from './collections.js';
import { getDistribution, getTier } from './data.js';

export { getDistribution, getTier };

export function getInstallStateText(skillName, index) {
  return getInstallState(index, skillName).label;
}

export function serializeSkillForJson(data, skill, installStateIndex) {
  return {
    name: skill.name,
    description: sanitizeSkillContent(skill.description || '').content,
    workArea: getSkillWorkArea(skill),
    branch: getSkillBranch(skill),
    category: skill.category || null,
    tier: getTier(skill),
    distribution: getDistribution(skill),
    source: skill.source || null,
    installSource: skill.installSource || null,
    trust: getTrust(skill),
    origin: getOrigin(skill),
    featured: skill.featured,
    verified: skill.verified,
    tags: Array.isArray(skill.tags) ? skill.tags : [],
    collections: getCollectionsForSkill(data, skill.name).map((collection) => collection.id),
    installState: getInstallStateText(skill.name, installStateIndex),
    whyHere: sanitizeSkillContent(skill.whyHere).content,
  };
}

export function colorizeInstallStateLabel(label) {
  return label ? `${colors.cyan}[${label}]${colors.reset}` : '';
}

export function getWorkAreas(data) {
  return Array.isArray(data.workAreas) ? data.workAreas : [];
}

export function getWorkAreaMeta(data, workAreaId) {
  return getWorkAreas(data).find((area) => area.id === workAreaId) || null;
}

export function formatWorkAreaTitle(workArea) {
  if (!workArea) return 'Other';
  return workArea
    .split('-')
    .map((token) => token.charAt(0).toUpperCase() + token.slice(1))
    .join(' ');
}

export function formatCount(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function textOrNull(value) {
  return typeof value === 'string' && value.trim() ? value : null;
}

export function getSkillWorkArea(skill) {
  return textOrNull(skill.workArea);
}

export function getSkillBranch(skill) {
  return textOrNull(skill.branch);
}

export function getOrigin(skill) {
  const fallback = skill.source === 'MoizIbnYousaf/Ai-Agent-Skills' ? 'authored' : 'curated';
  return textOrNull(skill.origin) || fallback;
}

export function getTrust(skill) {
  const fallback = skill.verified ? 'verified' : skill.featured ? 'reviewed' : 'listed';
  return textOrNull(skill.trust) || fallback;
}

export function getSyncMode(skill) {
  const origin = getOrigin(skill);
  const fallback = ['authored', 'adapted'].includes(origin) ? origin : 'snapshot';
  return textOrNull(skill.syncMode) || fallback;
}

export function getTierBadge(skill) {
  return getTier(skill) === 'house'
    ? `${colors.green}[house copy]${colors.reset}`
    : `${colors.magenta}[cataloged upstream]${colors.reset}`;
}

export function getSkillMeta(skill, includeCategory = true) {
  const workArea = getSkillWorkArea(skill);
  const placement = workArea
    ? [formatWorkAreaTitle(workArea), getSkillBranch(skill)].filter(Boolean).join(' / ')
    : includeCategory && skill.category;
  return [placement, getOrigin(skill), skill.source].filter(Boolean).join(' · ');
}
