import { openInBrowser } from './actions.js';

function syncArgs(skill) {
  if (skill.installedGlobally && skill.installedInProject) return ['sync', skill.name, '--all'];
  return ['sync', skill.name, skill.installedInProject ? '--project' : '--global'];
}

function workspaceCommands({ show, mutate }) {
  return [
    {
      id: 'add-from-library',
      label: 'Add From Library',
      detail: 'Pull a bundled pick into this workspace library',
      run: () => show({ type: 'add-from-library' }),
    },
    {
      id: 'add-from-repo',
      label: 'Add From Repo',
      detail: 'Catalog a new upstream skill from a GitHub repo',
      run: () => show({ type: 'add-from-repo' }),
    },
    {
      id: 'build-docs',
      label: 'Build Docs',
      detail: 'Regenerate README.md and WORK_AREAS.md for this workspace',
      run: () => mutate(['build-docs'], 'Workspace docs rebuilt.'),
    },
  ];
}

function skillCommands({ skill, previewMode, show, mutate, togglePreview }) {
  return [
    {
      id: 'curate',
      label: 'Curate Skill',
      detail: 'Edit placement, notes, trust, and labels for the focused pick',
      run: () => show({ type: 'curate' }),
    },
    skill.installStateLabel && {
      id: 'sync-skill',
      label: 'Sync Skill',
      detail: `Refresh the installed copy (${skill.installStateLabel})`,
      run: () => mutate(syncArgs(skill), `Refreshed ${skill.title}.`),
    },
    {
      id: 'install',
      label: 'Install Skill',
      detail: 'Open install choices for the focused skill',
      run: () => show({ type: 'install' }),
    },
    {
      id: 'toggle-preview',
      label: previewMode ? 'Hide Preview' : 'Show Preview',
      detail: 'Toggle the SKILL.md preview',
      run: togglePreview,
    },
    skill.sourceUrl && {
      id: 'open-upstream',
      label: 'Open Upstream',
      detail: 'Open the source repo URL in the browser',
      run: () => openInBrowser(skill.sourceUrl),
    },
  ].filter(Boolean);
}

/** The commands that make sense on the current screen. */
export function buildPaletteItems(context) {
  const { catalog, skill, canGoBack, themeLabel, showRoot, show, back, cycleTheme } = context;
  return [
    {
      id: 'go-areas',
      label: 'Shelves',
      detail: 'Jump to the work-area shelf view',
      run: () => showRoot('areas'),
    },
    {
      id: 'go-sources',
      label: 'Sources',
      detail: 'Jump to source provenance view',
      run: () => showRoot('sources'),
    },
    {
      id: 'go-installed',
      label: 'Installed',
      detail: 'See which library picks are installed globally or in the project',
      run: () => showRoot('installed'),
    },
    {
      id: 'search',
      label: 'Search',
      detail: 'Find a skill across the entire library',
      run: () => show({ type: 'search' }),
    },
    {
      id: 'review-library',
      label: 'Review Library',
      detail: 'Open the derived curator review queue',
      run: () => show({ type: 'review' }),
    },
    ...(catalog.mode === 'workspace' ? workspaceCommands(context) : []),
    {
      id: 'theme-cycle',
      label: 'Cycle house theme',
      detail: `Current theme: ${themeLabel}`,
      run: cycleTheme,
    },
    ...(canGoBack
      ? [{ id: 'back', label: 'Back', detail: 'Move one level up in the library', run: back }]
      : []),
    ...(skill ? skillCommands(context) : []),
    { id: 'help', label: 'Help', detail: 'Show keyboard help', run: () => show({ type: 'help' }) },
  ];
}

export function filterPaletteItems(items, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return items;
  return items.filter((item) => `${item.label} ${item.detail}`.toLowerCase().includes(needle));
}
