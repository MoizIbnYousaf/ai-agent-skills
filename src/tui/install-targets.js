import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { readInstalledMeta } from '../install/metadata.js';
import { AGENT_PATHS, SCOPES } from '../paths.js';

const AGENT_NAMES = {
  claude: 'Claude Code',
  cursor: 'Cursor',
  codex: 'Codex',
  amp: 'Amp',
  vscode: 'VS Code',
  copilot: 'GitHub Copilot',
  gemini: 'Gemini CLI',
  goose: 'Goose',
  opencode: 'OpenCode',
  letta: 'Letta',
  kilocode: 'Kilo Code',
  rovo: 'Rovo CLI',
  project: 'Any agent, in this project',
};

const HOME = os.homedir();

/** A folder the way people write it: from the home folder or from this one. */
export function shortPath(folder) {
  for (const [root, prefix] of [
    [process.cwd(), ''],
    [HOME, `~${path.sep}`],
  ]) {
    const relative = path.relative(root, folder);
    if (!relative.startsWith('..') && !path.isAbsolute(relative)) return `${prefix}${relative}`;
  }
  return folder;
}

function agentTarget(agent) {
  const label = AGENT_NAMES[agent] || agent;
  return {
    agent,
    label,
    note: shortPath(AGENT_PATHS[agent]),
    args: ['--agent', agent],
    done: `for ${label}`,
  };
}

const EVERY_PROJECT = {
  label: 'Every project',
  note: shortPath(SCOPES.global),
  args: ['--global'],
  done: 'for every project',
};

const THIS_PROJECT = {
  label: 'This project only',
  note: shortPath(SCOPES.project),
  args: ['--project'],
  done: 'for this project',
};

/** The places a skill can go first: the agent the browser was opened for, or both scopes. */
export function getMainTargets({ agent, scope }) {
  if (agent) return [agentTarget(agent)];
  return scope === 'project' ? [THIS_PROJECT, EVERY_PROJECT] : [EVERY_PROJECT, THIS_PROJECT];
}

export function getOtherAgentTargets({ agent }) {
  return Object.keys(AGENT_NAMES)
    .filter((name) => name !== agent && (agent || name !== 'claude'))
    .map(agentTarget);
}

const FROM = { [EVERY_PROJECT.label]: 'from every project', [THIS_PROJECT.label]: 'from this project' };

/**
 * Every folder that holds this skill, for each place the browser can install to.
 * `isManaged` is whether this tool put it there: the `uninstall` command deletes any folder with the name.
 */
export function findCopies(name) {
  const places = [
    { ...EVERY_PROJECT, root: SCOPES.global },
    { ...THIS_PROJECT, root: SCOPES.project },
    ...Object.keys(AGENT_NAMES).map((agent) => ({ ...agentTarget(agent), root: AGENT_PATHS[agent] })),
  ];
  const isFirst = ({ root }, index) => places.findIndex((place) => place.root === root) === index;
  return places.filter(isFirst).flatMap(({ label, args, done, root }) => {
    const folder = path.join(root, name);
    if (!fs.existsSync(path.join(folder, 'SKILL.md'))) return [];
    const meta = readInstalledMeta(folder);
    return {
      label,
      args,
      done,
      from: FROM[label] || `from ${label}`,
      folder: shortPath(folder),
      isManaged: Boolean(meta),
      isLink: fs.lstatSync(folder).isSymbolicLink(),
      source: meta && getSource(name, meta),
    };
  });
}

/** What to install to get the same skill again. It can have come from another place than the library. */
function getSource(name, { sourceType, repo, url, ref, path: folder }) {
  const from = { github: repo, git: url, local: folder }[sourceType];
  if (!from) return [name];
  return [from, '--skill', name, ...(ref ? ['--ref', ref] : [])];
}

/** Changes when a skill is installed, updated or removed outside the browser. */
export function getInstalledStamp() {
  return [SCOPES.global, SCOPES.project]
    .map((root) => {
      try {
        return `${fs.statSync(root).mtimeMs}`;
      } catch {
        return '';
      }
    })
    .join(' ');
}
