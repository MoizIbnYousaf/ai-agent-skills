/** Who wrote the skills in a repository. Without an entry here, its owner's name on GitHub. */
const SOURCE_TITLES = {
  'cursor/plugins': 'Lauren Tan',
  'emilkowalski/skills': 'Emil Kowalski',
  'mattpocock/skills': 'Matt Pocock',
  'MoizIbnYousaf/Ai-Agent-Skills': 'Moiz',
  'MoizIbnYousaf/marketing-cli': 'Moiz',
  'anthropics/skills': 'Anthropic',
  'anthropics/claude-code': 'Anthropic Claude Code',
  'openai/skills': 'OpenAI',
  'wshobson/agents': 'wshobson',
  'ComposioHQ/awesome-claude-skills': 'Composio',
  'shadcn-ui/ui': 'shadcn',
};

const WORD_TITLES = {
  ai: 'AI',
  ci: 'CI',
  docs: 'Docs',
  docx: 'DOCX',
  figma: 'Figma',
  jira: 'Jira',
  llms: 'LLMs',
  mcp: 'MCP',
  openai: 'OpenAI',
  pdf: 'PDF',
  pptx: 'PPTX',
  qa: 'QA',
  ui: 'UI',
  xlsx: 'XLSX',
};

function titleizeWord(word) {
  return WORD_TITLES[word.toLowerCase()] || word.charAt(0).toUpperCase() + word.slice(1);
}

export function humanizeSlug(slug) {
  return slug.split('-').filter(Boolean).map(titleizeWord).join(' ');
}

export function getSourceTitle(source = '') {
  return SOURCE_TITLES[source] || source.split('/')[0];
}
