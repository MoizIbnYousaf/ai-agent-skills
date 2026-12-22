import { error, isInteractiveTerminal, log, resetOutputState } from '../ui/output.js';

/** Open the terminal browser. */
export async function browseLibrary({ explicitAgent, agents, scope, agentAccess }) {
  if (!isInteractiveTerminal()) {
    error('The interactive browser requires a TTY terminal.');
    log('Try: npx ai-agent-skills list, search, info, or preview');
    process.exitCode = 1;
    return;
  }

  // Loaded on demand, so other commands do not wait for the browser's code.
  const { launchTui } = await import('../tui/index.js');
  await launchTui({ agent: explicitAgent ? agents[0] : null, scope: scope || 'global', agentAccess });
}

/** An MCP server on stdin and stdout, for a browser that was opened with --agent-access. */
export async function serveBrowser() {
  // Standard output belongs to the protocol, and the JSON that commands print into a pipe would break it.
  resetOutputState('text', 'mcp');
  const { AGENT_SERVER } = await import('../tui/index.js');
  const { agentServer } = await import('../../vendor/tui/agent.js');
  agentServer({ name: AGENT_SERVER }).serve();
}
