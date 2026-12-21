const SKILLS_CLI = 'skills@1.4.5';

/** Our agent names, and what skills.sh calls them. */
const SKILLS_CLI_AGENTS = {
  claude: 'claude-code',
  cursor: 'cursor',
  amp: 'amp',
  vscode: 'github-copilot',
  copilot: 'github-copilot',
  codex: 'codex',
  kilocode: 'kilo',
  gemini: 'gemini-cli',
  goose: 'goose',
  opencode: 'opencode',
};

const GITHUB_REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function shellQuote(value) {
  const text = String(value);
  if (/^[a-zA-Z0-9._:/=@-]+$/.test(text)) return text;
  return `'${text.replace(/'/g, `'\\''`)}'`;
}

function isOnGitHub(skill) {
  return (
    GITHUB_REPO.test(skill.source) &&
    URL.canParse(skill.sourceUrl) &&
    new URL(skill.sourceUrl).hostname === 'github.com'
  );
}

export function getInstallCommand(skill, scope) {
  const scopeFlag = scope === 'project' ? ' -p' : '';
  return `npx ai-agent-skills install ${shellQuote(skill.name)}${scopeFlag}`;
}

export function getInstallCommandForAgent(skill, agent) {
  return `npx ai-agent-skills install ${shellQuote(skill.name)} --agent ${shellQuote(agent)}`;
}

/** How to install a skill from its own repository with skills.sh, or null when that cannot work. */
export function getSkillsInstallSpec(skill, agent) {
  const skillsAgent = SKILLS_CLI_AGENTS[agent];
  if (!skillsAgent || !isOnGitHub(skill)) return null;

  const repoUrl = `https://github.com/${skill.source}`;
  const addArgs = ['add', repoUrl, '--skill', skill.name, '--agent', skillsAgent, '-y'];
  return {
    binary: 'npm',
    args: ['exec', '--yes', `--package=${SKILLS_CLI}`, 'skills', '--', ...addArgs],
    command: ['npx', '--yes', SKILLS_CLI, ...addArgs].map(shellQuote).join(' '),
  };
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
