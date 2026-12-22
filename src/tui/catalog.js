import fs from 'node:fs';
import path from 'node:path';

import { getCollections, getCollectionsForSkill } from '../catalog/collections.js';
import { getSiblingRecommendations, rankByCuration, sortSkillsByCuration } from '../catalog/curation.js';
import { loadCatalogData } from '../catalog/data.js';
import { buildDependencyGraph } from '../catalog/dependencies.js';
import { resolveCatalogSkillSourcePath, shouldTreatCatalogSkillAsHouse } from '../catalog/paths.js';
import { getWorkAreaMeta, getWorkAreas } from '../catalog/skill.js';
import { getSourceTitle, humanizeSlug } from '../catalog/titles.js';
import { buildInstallStateIndex, getInstallState } from '../install/state.js';
import { resolveLibraryContext } from '../library/context.js';

function readSkillMarkdown(skill, context) {
  const skillDir = resolveCatalogSkillSourcePath(skill.name, { sourceContext: context, skill });
  try {
    return fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
  } catch {
    return null;
  }
}

/** The folder with a skill's files: this library's copy, or else the installed one. Null when there is none. */
function findSkillFolder(skill, { vendored, installState, targets, context }) {
  if (vendored) return resolveCatalogSkillSourcePath(skill.name, { sourceContext: context, skill });
  const target = targets.find(({ scope }) => installState[scope]);
  return target ? path.join(target.path, skill.name) : null;
}

/** Add what the screens show to each catalog entry: titles, install state, markdown and search text. */
function buildSkills(data, context) {
  const installStateIndex = buildInstallStateIndex();
  const { requiresMap, requiredByMap } = buildDependencyGraph(data);
  const { score } = rankByCuration(data);

  return data.skills.map((skill) => {
    const title = humanizeSlug(skill.name);
    const workAreaTitle =
      getWorkAreaMeta(data, skill.workArea)?.title ?? humanizeSlug(skill.workArea || 'other');
    const branchTitle = humanizeSlug(skill.branch || 'misc');
    const sourceTitle = getSourceTitle(skill.source);
    const collections = getCollectionsForSkill(data, skill.name).map((collection) => collection.title);
    const installState = getInstallState(installStateIndex, skill.name);
    const vendored = shouldTreatCatalogSkillAsHouse(skill, context);

    return {
      ...skill,
      title,
      vendored,
      workAreaTitle,
      branchTitle,
      repoUrl: skill.sourceUrl || null,
      sourceTitle,
      collections,
      installStateLabel: installState.label,
      installedGlobally: installState.global,
      installedInProject: installState.project,
      requiresTitles: requiresMap.get(skill.name).map(humanizeSlug),
      requiredByTitles: requiredByMap.get(skill.name).map(humanizeSlug),
      curationScore: score(skill),
      folder: findSkillFolder(skill, { vendored, installState, targets: installStateIndex.targets, context }),
      markdown: vendored ? readSkillMarkdown(skill, context) : null,
      searchText: [
        skill.name,
        title,
        skill.description,
        skill.workArea,
        workAreaTitle,
        skill.branch,
        branchTitle,
        skill.source,
        sourceTitle,
        ...(skill.tags || []),
        ...collections,
        skill.whyHere,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
    };
  });
}

function buildCollections(data, skills) {
  const skillsByName = new Map(skills.map((skill) => [skill.name, skill]));
  return getCollections(data).map(({ id, title, description = '', skills: names = [] }) => ({
    id,
    title,
    description,
    skills: names.map((name) => skillsByName.get(name)).filter(Boolean),
    installCommand: `npx ai-agent-skills install --collection ${id} -p`,
  }));
}

const countDistinct = (skills, field) => new Set(skills.map((skill) => skill[field])).size;

const bySizeThenTitle = (left, right) =>
  right.skillCount - left.skillCount || left.title.localeCompare(right.title);

function buildAreaBranch(data, id, skills) {
  const repoTitles = [...new Set(skills.map((skill) => skill.sourceTitle))].sort();
  return {
    id,
    title: skills[0].branchTitle,
    skills: sortSkillsByCuration(data, skills),
    skillCount: skills.length,
    repoCount: repoTitles.length,
    repoTitles,
  };
}

/** Shelves that skills name but the library does not list, as after an edit by hand. */
function getUnlistedAreas(data, skills) {
  const listed = new Set(getWorkAreas(data).map(({ id }) => id));
  const missing = skills.filter((skill) => !listed.has(skill.workArea));
  return [...new Map(missing.map((skill) => [skill.workArea, skill.workAreaTitle]))].map(([id, title]) => ({
    id,
    title,
    description: '',
    isUnlisted: true,
  }));
}

function buildAreas(data, skills) {
  return [...getWorkAreas(data), ...getUnlistedAreas(data, skills)].map((area) => {
    const { id, title, description, isUnlisted = false } = area;
    const areaSkills = skills.filter((skill) => skill.workArea === id);
    return {
      id,
      title,
      description,
      isUnlisted,
      skillCount: areaSkills.length,
      repoCount: countDistinct(areaSkills, 'source'),
      branches: [...Map.groupBy(areaSkills, (skill) => skill.branch)]
        .map(([branchId, members]) => buildAreaBranch(data, branchId, members))
        .sort(bySizeThenTitle),
    };
  });
}

function buildSourceBranch(data, id, skills) {
  return {
    id,
    title: skills[0].branchTitle,
    areaTitle: skills[0].workAreaTitle,
    skills: sortSkillsByCuration(data, skills),
    skillCount: skills.length,
  };
}

function buildSource(data, slug, skills) {
  return {
    slug,
    title: getSourceTitle(slug),
    skillCount: skills.length,
    branchCount: countDistinct(skills, 'branchTitle'),
    areaCount: countDistinct(skills, 'workAreaTitle'),
    mirrorCount: skills.filter((skill) => skill.syncMode === 'mirror').length,
    snapshotCount: skills.filter((skill) => skill.syncMode === 'snapshot').length,
    skills: sortSkillsByCuration(data, skills),
    branches: [...Map.groupBy(skills, (skill) => `${skill.workArea}:${skill.branch}`)]
      .map(([branchId, members]) => buildSourceBranch(data, branchId, members))
      .sort(bySizeThenTitle),
  };
}

/** The library as the browser shows it: every skill once, and grouped by collection, shelf and source. */
export function buildCatalog(context = resolveLibraryContext()) {
  const data = loadCatalogData(context);
  const skills = buildSkills(data, context);

  return {
    mode: context.mode,
    total: data.total,
    skills: sortSkillsByCuration(data, skills),
    collections: buildCollections(data, skills),
    areas: buildAreas(data, skills),
    sources: [...Map.groupBy(skills, (skill) => skill.source)]
      .map(([slug, members]) => buildSource(data, slug, members))
      .sort(bySizeThenTitle),
  };
}

/** Skills to show next to this one. Collections here hold whole skills, and the ranking works on names. */
export function getNeighbors(catalog, skill, limit) {
  const collections = catalog.collections.map((collection) => ({
    ...collection,
    skills: collection.skills.map(({ name }) => name),
  }));
  return getSiblingRecommendations({ ...catalog, collections }, skill, limit);
}
