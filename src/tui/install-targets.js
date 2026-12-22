import os from 'node:os';
import path from 'node:path';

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

/** A folder the way people write it: from the home folder or from this one. */
function shortPath(folder) {
  for (const [root, prefix] of [
    [process.cwd(), ''],
    [os.homedir(), `~${path.sep}`],
  ]) {
    const relative = path.relative(root, folder);
    if (!relative.startsWith('..') && !path.isAbsolute(relative)) return `${prefix}${relative}`;
  }
  return folder;
}

function agentTarget(agent) {
  const label = AGENT_NAMES[agent] || agent;
  return { label, note: shortPath(AGENT_PATHS[agent]), args: ['--agent', agent], done: `for ${label}` };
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
