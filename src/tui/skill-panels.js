import {
  getInstallCommand,
  getInstallCommandForAgent,
  getSkillsInstallSpec,
} from '../catalog/install-commands.js';
import { getDistributionLabel, getTierLabel } from './items.js';
import { compactText, formatPreviewLines } from './text.js';

const PREVIEW_LINES = 12;
const MICRO_PREVIEW_LINES = 5;

/** Wording that changes with the layout of the skill page. */
const WORDING = {
  micro: {
    editorialFooter:
      'This is the curator note first, so the page reads like a shelf pick before it reads like a utility screen.',
    previewFooter: 'Press p to close preview.',
  },
  stacked: {
    editorialFooter: 'The first screen should tell you why a pick is here before it asks you to install it.',
    previewFooter: 'Press p to close preview · i to open install choices',
    installNote: 'Use the curated install path when you want the library copy and the shelf context.',
    installNoteWithSkillsSh: 'skills.sh is also available if you want the upstream repository path.',
    skillsShFooter: 'This path follows the external skills ecosystem.',
  },
  wide: {
    editorialFooter: 'The first screen should tell you why a pick is here before it asks you to install it.',
    previewFooter: 'Press p to close preview · i to open install choices',
    installNote: 'This skill currently installs through the curated library path only.',
    installNoteWithSkillsSh: 'skills.sh is available if you want to install directly from the upstream repo.',
    skillsShFooter: 'This path installs from the upstream repo.',
  },
};

function getEditorialLines(skill) {
  return [
    ...new Set([skill.whyHere, skill.description]),
    skill.requiresTitles.length > 0 && `Depends on: ${skill.requiresTitles.join(', ')}`,
    skill.requiredByTitles.length > 0 && `Used by: ${skill.requiredByTitles.join(', ')}`,
  ].filter(Boolean);
}

function getPreviewLines(skill) {
  const lines = formatPreviewLines(skill.markdown, PREVIEW_LINES);
  if (lines.length > 0) return lines;
  return [
    'No bundled SKILL.md is stored locally for this pick.',
    skill.sourceUrl
      ? 'Use the install command or upstream link when you want the live source directly.'
      : 'Use the install command or local source path when you want the full skill body directly.',
  ];
}

function getInstallStateLine(skill) {
  return `Install state: ${skill.installStateLabel || 'not installed in the standard scopes'}`;
}

function getProvenanceLines(skill, layout) {
  const collections = layout === 'wide' ? skill.collections : skill.collections.slice(0, 2);
  return [
    `${skill.workAreaTitle} shelf · ${skill.branchTitle}`,
    `${getTierLabel(skill)} · ${getDistributionLabel(skill)} · ${skill.trust}`,
    getInstallStateLine(skill),
    `Source: ${skill.source}`,
    `Collections: ${collections.join(', ') || 'none'}`,
  ];
}

function getNeighborLines(relatedSkills) {
  if (relatedSkills.length === 0) {
    return ['Explore the rest of this shelf from the collection and work area views.'];
  }
  return relatedSkills.map((skill) => `${skill.title} · ${skill.workAreaTitle} / ${skill.branchTitle}`);
}

function getInstallLines(skill, note) {
  return [
    skill.tier === 'house'
      ? 'Installs from the bundled house copy in this library.'
      : `Installs live from ${skill.installSource || skill.source}.`,
    getInstallStateLine(skill),
    `${getTierLabel(skill)} / ${getDistributionLabel(skill)}`,
    note,
  ];
}

function getInstallFooter(skill, layout) {
  if (layout === 'micro') return `i install · p preview${skill.sourceUrl ? ' · o upstream' : ''}`;
  return `Press i to choose install path${skill.sourceUrl ? ' · o opens the upstream source' : ''}`;
}

/**
 * Everything the skill page says, as named panels for the Inspector.
 * `skillsSh` and `sourceUrl` are null when they do not apply to the skill.
 */
export function describeSkillPanels({ skill, scope, agent, relatedSkills, layout }) {
  const wording = WORDING[layout];
  const isMicro = layout === 'micro';
  const provenance = getProvenanceLines(skill, layout);
  const neighbors = getNeighborLines(relatedSkills);
  const preview = getPreviewLines(skill);
  const skillsInstall = getSkillsInstallSpec(skill, agent);
  const installNote = skillsInstall ? wording.installNoteWithSkillsSh : wording.installNote;

  return {
    editorial: {
      title: 'Why it belongs',
      eyebrow: 'Editorial note',
      lines: getEditorialLines(skill),
      footer: wording.editorialFooter,
    },
    preview: {
      title: 'Bundled preview',
      eyebrow: 'SKILL.md excerpt',
      lines: isMicro ? preview.slice(0, MICRO_PREVIEW_LINES) : preview,
      footer: wording.previewFooter,
    },
    install: {
      title: 'Install',
      eyebrow: 'Next action',
      lines: getInstallLines(skill, isMicro ? provenance[0] : installNote),
      command: agent ? getInstallCommandForAgent(skill, agent) : getInstallCommand(skill, scope),
      footer: getInstallFooter(skill, layout),
    },
    skillsSh: skillsInstall && {
      title: 'Alternate install path',
      eyebrow: 'skills.sh',
      lines: ['Use the open skills CLI to install this skill directly from its upstream repository.'],
      command: skillsInstall.command,
      footer: wording.skillsShFooter,
    },
    sourceUrl: skill.sourceUrl
      ? {
          title: 'Source URL',
          eyebrow: 'Upstream provenance',
          lines: [compactText(skill.sourceUrl, 54)],
          footer: 'o opens the upstream source in your browser.',
        }
      : null,
    provenance: {
      title: 'Provenance',
      eyebrow: 'Shelf and source',
      lines: isMicro ? provenance.slice(1) : provenance,
      footer: isMicro ? neighbors[0] : 'Shelf placement and provenance stay visible here.',
    },
    neighbors: {
      title: 'Neighboring shelf picks',
      eyebrow: 'Closest useful neighbors',
      lines: neighbors,
      footer: 'Nearby recommendations prefer the same work area, then the same shelf.',
    },
  };
}

export function getSkillActions(skill, { layout, previewMode }) {
  if (layout === 'micro') {
    return [
      { label: 'i Install', primary: true },
      { label: previewMode ? 'p Hide preview' : 'p Preview' },
      ...(skill.sourceUrl ? [{ label: 'o Upstream' }] : []),
    ];
  }
  return [
    { label: 'i Install this skill', primary: true },
    { label: previewMode ? 'p Hide preview' : 'p Preview bundled SKILL.md' },
    ...(skill.sourceUrl ? [{ label: 'o Open upstream' }] : []),
  ];
}
