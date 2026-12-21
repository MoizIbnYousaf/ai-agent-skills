import { spawnSync } from 'node:child_process';

import { installCatalogSkill } from '../install/plan.js';
import { AGENT_PATHS, SCOPES } from '../paths.js';
import { error, isInteractiveTerminal, log } from '../ui/output.js';

/** Open the terminal browser, then carry out whatever the user chose in it. */
export async function browseLibrary({ explicitAgent, agents, scope }) {
  if (!isInteractiveTerminal()) {
    error('The interactive browser requires a TTY terminal.');
    log('Try: npx ai-agent-skills list, search, info, or preview');
    process.exitCode = 1;
    return;
  }

  // Loaded on demand so other commands never pay for Ink and React.
  const { launchTui } = await import('../tui/index.js');
  const action = await launchTui({
    agent: explicitAgent ? agents[0] : null,
    scope: scope || 'global',
  });

  if (action?.type === 'install') {
    const target = action.agent ? AGENT_PATHS[action.agent] : SCOPES[action.scope || 'global'];
    await installCatalogSkill(action.skillName, [target]);
  } else if (action?.type === 'skills-install') {
    runExternalInstall(action);
  }
}

function runExternalInstall({ binary, args, command }) {
  const { status } = spawnSync(binary, args, { stdio: 'inherit' });
  if (status === 0) return;

  error('skills.sh install failed.');
  if (command) log(`Retry manually:\n  ${command}`);
  process.exitCode = status || 1;
}
