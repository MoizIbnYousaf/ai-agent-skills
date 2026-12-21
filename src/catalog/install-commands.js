const GITHUB_REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function shellQuote(value) {
  const text = String(value);
  if (/^[a-zA-Z0-9._:/=@-]+$/.test(text)) return text;
  return `'${text.replace(/'/g, `'\\''`)}'`;
}

export function getInstallCommand(skill, scope) {
  const scopeFlag = scope === 'project' ? ' -p' : '';
  return `npx ai-agent-skills install ${shellQuote(skill.name)}${scopeFlag}`;
}

export function getInstallCommandForAgent(skill, agent) {
  return `npx ai-agent-skills install ${shellQuote(skill.name)} --agent ${shellQuote(agent)}`;
}

/** How to install an upstream skill straight from GitHub with this CLI, or null for any other skill. */
export function getGitHubInstallSpec(skill, agent) {
  const isExternal = skill.tier === 'upstream' && skill.source !== 'MoizIbnYousaf/Ai-Agent-Skills';
  if (!isExternal || !skill.sourceUrl || !GITHUB_REPO.test(skill.source)) return null;

  const source = skill.installSource;
  return {
    source,
    command: `npx ai-agent-skills install ${shellQuote(source)} --agent ${shellQuote(agent)}`,
  };
}
