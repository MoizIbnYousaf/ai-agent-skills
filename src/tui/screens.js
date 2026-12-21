import { LIBRARY_THESIS, sourceNoteFor } from './constants.js';
import {
  getAreaItems,
  getInstalledItems,
  getShelfItems,
  getSkillItems,
  getSourceBranchItems,
  getSourceItems,
} from './items.js';

/** Find the catalog records that a navigation entry points at. */
export function locate(catalog, entry) {
  const area = catalog.areas.find((candidate) => candidate.id === entry.areaId) || null;
  const source = catalog.sources.find((candidate) => candidate.slug === entry.sourceSlug) || null;
  const branch = (area || source)?.branches.find((candidate) => candidate.id === entry.branchId) || null;
  const skill = catalog.skills.find((candidate) => candidate.name === entry.skillName) || null;
  return { area, source, branch, skill };
}

const openSkill = (id) => ({ type: 'skill', skillName: id });

const ROOT_VIEWS = {
  areas: {
    label: 'Shelves',
    eyebrow: 'Shelf',
    title: LIBRARY_THESIS,
    subtitle: 'Start with the work. Each shelf stays small enough to browse quickly.',
    items: getShelfItems,
    open: (id) => ({ type: 'area', areaId: id }),
  },
  sources: {
    label: 'Sources',
    eyebrow: 'Source',
    title: 'Trusted publishers',
    subtitle: 'See where the picks come from and which lanes each publisher feeds into the library.',
    items: getSourceItems,
    open: (id) => ({ type: 'source', sourceSlug: id }),
  },
  installed: {
    label: 'Installed',
    eyebrow: 'Installed',
    title: 'Installed',
    subtitle: 'Standard scope installs only: global and project.',
    items: getInstalledItems,
    open: openSkill,
  },
};

export function getLibraryMeta(catalog) {
  return [`${catalog.total} skills`, `${catalog.areas.length} shelves`, `${catalog.sources.length} sources`];
}

function homeScreen(catalog, rootMode) {
  const view = ROOT_VIEWS[rootMode];
  const items = view.items(catalog);
  return {
    mode: view.label.toUpperCase(),
    title: view.title,
    subtitle: view.subtitle,
    meta: getLibraryMeta(catalog),
    hint: 'Arrow keys move · Enter drills in · / searches · : command palette',
    grid: 'home-grid',
    items,
    open: view.open,
    preview: (index) => ({
      title: items[index].title,
      eyebrow: view.eyebrow,
      lines: [items[index].description, ...(items[index].sampleLines || [])],
      footer: 'Enter opens the focused tile',
    }),
  };
}

function areaScreen(area) {
  return {
    mode: 'AREA',
    title: area.title,
    subtitle: area.description,
    meta: [`${area.skillCount} skills`, `${area.branches.length} branches`, `${area.repoCount} repos`],
    hint: 'Arrow keys move across lanes · Enter opens a branch · b goes back',
    grid: 'home-grid',
    items: getAreaItems(area),
    open: (id) => ({ type: 'branch', areaId: area.id, branchId: id }),
    preview: (index) => {
      const branch = area.branches[index];
      const examples = branch.skills.slice(0, 2).map((skill) => skill.title);
      return {
        title: branch.title,
        eyebrow: 'Lane preview',
        lines: [
          `Carries ${branch.skillCount} skills from ${branch.repoCount} source repos.`,
          `Examples: ${examples.join(', ')}`,
        ],
        footer: 'Enter opens the focused branch',
      };
    },
  };
}

function sourceScreen(source) {
  const topImports = source.skills.slice(0, 3).map((skill) => skill.title);
  return {
    mode: 'SOURCE',
    title: source.title,
    subtitle: sourceNoteFor(source.slug, 'A source view of the library: what this source contributes.'),
    meta: [
      `${source.skillCount} skills`,
      `${source.branchCount} branches`,
      `${source.mirrorCount} mirrors`,
      `${source.snapshotCount} snapshots`,
    ],
    hint: 'Arrow keys move across lanes · Enter opens a branch · b goes back',
    grid: 'home-grid',
    items: getSourceBranchItems(source),
    open: (id) => ({ type: 'sourceBranch', sourceSlug: source.slug, branchId: id }),
    preview: (index) => {
      const branch = source.branches[index];
      const contribution = `${branch.skillCount} skills into ${branch.areaTitle}.`;
      return {
        title: branch.title,
        eyebrow: 'Source contribution',
        lines: [
          sourceNoteFor(source.slug, `${source.title} contributes ${contribution}`),
          `Top imports here: ${topImports.join(', ')}`,
          `This branch contributes ${contribution}`,
        ],
        footer: 'Enter opens the focused branch',
      };
    },
  };
}

function skillListScreen({ branch, subtitle, meta, eyebrow }) {
  return {
    mode: 'BRANCH',
    title: branch.title,
    subtitle,
    meta: [`${branch.skillCount} skills`, ...meta],
    hint: 'Arrow keys move across skills · Enter opens a skill · b goes back',
    grid: 'skill-grid',
    items: getSkillItems(branch.skills),
    open: openSkill,
    preview: (index) => {
      const skill = branch.skills[index];
      return {
        title: skill.title,
        eyebrow: eyebrow(skill),
        lines: [skill.description, skill.whyHere],
        footer: 'Enter opens the focused skill',
      };
    },
  };
}

/** Describe a browsing screen as data. Returns null for a skill page, or when the entry no longer exists. */
export function describeScreen(catalog, entry, rootMode) {
  if (entry.type === 'home') return homeScreen(catalog, rootMode);

  const { area, source, branch } = locate(catalog, entry);
  if (entry.type === 'area' && area) return areaScreen(area);
  if (entry.type === 'source' && source) return sourceScreen(source);
  if (entry.type === 'branch' && branch) {
    return skillListScreen({
      branch,
      subtitle: `Inside ${area.title.toLowerCase()}, this lane currently carries ${branch.skillCount} skills.`,
      meta: [`${branch.repoCount} repos`, ...branch.repoTitles.slice(0, 2)],
      eyebrow: (skill) => `${skill.sourceTitle} · ${skill.trust} · ${skill.syncMode}`,
    });
  }
  if (entry.type === 'sourceBranch' && branch) {
    return skillListScreen({
      branch,
      subtitle: `${source.title} feeds this lane into the library.`,
      meta: [branch.areaTitle, source.title],
      eyebrow: (skill) => `${skill.workAreaTitle} / ${skill.branchTitle}`,
    });
  }
  return null;
}

export function buildBreadcrumbs(catalog, stack, rootMode) {
  const trail = ['Atlas', ROOT_VIEWS[rootMode].label];
  for (const entry of stack) {
    const { area, source, branch, skill } = locate(catalog, entry);
    trail.push(area?.title, source?.title, branch?.title, skill?.title);
  }
  return trail.filter(Boolean).filter((title, index, titles) => title !== titles[index - 1]);
}
