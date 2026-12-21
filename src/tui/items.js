import { sourceNoteFor } from './constants.js';
import { formatCount } from '../catalog/skill.js';

export function getTierLabel(skill) {
  return skill.tier === 'house' ? 'House copy' : 'Cataloged upstream';
}

export function getDistributionLabel(skill) {
  return skill.distribution === 'bundled' ? 'Bundled install' : 'Live install';
}

export function getShelfItems(catalog) {
  return catalog.areas
    .filter((area) => area.skillCount > 0)
    .map((area) => {
      const startWith = catalog.skills.filter((skill) => skill.workArea === area.id).slice(0, 4);
      return {
        id: area.id,
        title: area.title,
        count: formatCount(area.skillCount, 'skill'),
        description: area.description,
        chips: area.branches.slice(0, 2).map((branch) => branch.title),
        sampleLines: [`Start with: ${startWith.map((skill) => skill.title).join(', ')}`],
        footerLeft: `${formatCount(area.repoCount, 'repo')} · ${formatCount(area.branches.length, 'lane')}`,
        footerRight: 'Open',
      };
    });
}

export function getSourceItems(catalog) {
  return catalog.sources.map((source) => ({
    id: source.slug,
    title: source.title,
    count: formatCount(source.skillCount, 'skill'),
    description: sourceNoteFor(source.slug),
    chips: source.branches.slice(0, 2).map((branch) => `${branch.areaTitle} / ${branch.title}`),
    sampleLines: source.skills.slice(0, 2).map((skill) => `${skill.title} · ${skill.workAreaTitle}`),
    footerLeft: `${formatCount(source.areaCount, 'shelf', 'shelves')} · ${formatCount(source.branchCount, 'lane')}`,
    footerRight: 'Open',
  }));
}

/** A lane with one skill is described by that skill. */
function describeLane(branch, description) {
  return branch.skillCount === 1 ? branch.skills[0].whyHere || branch.skills[0].description : description;
}

export function getAreaItems(area) {
  return area.branches.map((branch) => ({
    id: branch.id,
    title: branch.title,
    count: formatCount(branch.skillCount, 'pick'),
    description: describeLane(
      branch,
      `${branch.title} is one thread inside ${area.title.toLowerCase()}, shaped by ${branch.repoTitles.join(', ')}.`,
    ),
    chips: branch.repoTitles.slice(0, 2),
    sampleLines: branch.skills.slice(0, 2).map((skill) => `${skill.title} · ${skill.sourceTitle}`),
    footerLeft: formatCount(branch.repoCount, 'publisher'),
    footerRight: 'Open',
  }));
}

export function getSourceBranchItems(source) {
  return source.branches.map((branch) => ({
    id: branch.id,
    title: `${branch.areaTitle} / ${branch.title}`,
    count: formatCount(branch.skillCount, 'pick'),
    description: describeLane(branch, `${source.title} feeds this lane into ${branch.areaTitle}.`),
    chips: [],
    sampleLines: branch.skills.slice(0, 2).map((skill) => skill.title),
    footerLeft: `${branch.areaTitle} · ${formatCount(branch.skillCount, 'pick')}`,
    footerRight: 'Open',
  }));
}

export function getSkillItems(skills) {
  return skills.map((skill) => ({
    id: skill.name,
    title: skill.title,
    count: skill.verified ? 'verified' : skill.origin,
    description: skill.whyHere || skill.description,
    chips: [skill.installStateLabel, skill.sourceTitle, skill.syncMode].filter(Boolean),
    sampleLines: [],
    footerLeft: `${skill.workAreaTitle} / ${skill.branchTitle}`,
    footerRight: 'Inspect',
  }));
}

export function getInstalledItems(catalog) {
  return getSkillItems(catalog.skills.filter((skill) => skill.installStateLabel));
}
