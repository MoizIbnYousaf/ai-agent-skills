import { error, isInteractiveTerminal, log } from '../ui/output.js';

/** Open the terminal browser. */
export async function browseLibrary({ explicitAgent, agents, scope }) {
  if (!isInteractiveTerminal()) {
    error('The interactive browser requires a TTY terminal.');
    log('Try: npx ai-agent-skills list, search, info, or preview');
    process.exitCode = 1;
    return;
  }

  // Loaded on demand, so other commands do not wait for the browser's code.
  const { launchTui } = await import('../tui/index.js');
  await launchTui({ agent: explicitAgent ? agents[0] : null, scope: scope || 'global' });
}
