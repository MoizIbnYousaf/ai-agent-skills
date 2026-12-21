import { loadConfig, saveConfig } from '../config.js';
import { AGENT_PATHS, CONFIG_FILE } from '../paths.js';
import { colors } from '../ui/colors.js';
import { error, isJsonOutput, log, setJsonResultData, success } from '../ui/output.js';

export function showConfig() {
  const config = loadConfig();

  if (isJsonOutput()) {
    setJsonResultData({
      path: CONFIG_FILE,
      config: {
        defaultAgent: config.defaultAgent || 'claude',
        agents: config.agents || null,
        autoUpdate: config.autoUpdate || false,
      },
    });
    return;
  }

  log(`\n${colors.bold}Configuration${colors.reset}`);
  log(`${colors.dim}File: ${CONFIG_FILE}${colors.reset}\n`);

  log(`${colors.bold}defaultAgent:${colors.reset} ${config.defaultAgent || 'claude'}`);
  log(
    `${colors.bold}agents:${colors.reset}       ${config.agents ? config.agents.join(', ') : '(not set, uses defaultAgent)'}`,
  );
  log(`${colors.bold}autoUpdate:${colors.reset}   ${config.autoUpdate || false}`);

  log(`\n${colors.dim}Set default agents: npx ai-agent-skills config --agents claude,cursor${colors.reset}`);
}

export function setConfig(key, value) {
  const config = loadConfig();
  const validAgents = Object.keys(AGENT_PATHS);

  if (key === 'default-agent' || key === 'defaultAgent') {
    if (!AGENT_PATHS[value]) {
      error(`Invalid agent: ${value}`);
      log(`Valid agents: ${validAgents.join(', ')}`);
      return false;
    }
    config.defaultAgent = value;
  } else if (key === 'agents') {
    // Parse comma-separated agents list
    const agentsList = value
      .split(',')
      .map((a) => a.trim())
      .filter((a) => validAgents.includes(a));
    if (agentsList.length === 0) {
      error(`No valid agents in: ${value}`);
      log(`Valid agents: ${validAgents.join(', ')}`);
      return false;
    }
    config.agents = agentsList;
  } else if (key === 'auto-update' || key === 'autoUpdate') {
    config.autoUpdate = value === 'true' || value === true;
  } else {
    error(`Unknown config key: ${key}`);
    return false;
  }

  if (saveConfig(config)) {
    if (isJsonOutput()) {
      setJsonResultData({
        key,
        value,
        path: CONFIG_FILE,
        config,
      });
      return true;
    }
    success(`Config updated: ${key} = ${value}`);
    return true;
  }
  return false;
}
