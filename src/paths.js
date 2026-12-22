import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT_DIR = fileURLToPath(new URL('..', import.meta.url));

export const SKILLS_DIR = path.join(ROOT_DIR, 'skills');

export const SKILLS_JSON_PATH = path.join(ROOT_DIR, 'skills.json');

export const README_PATH = path.join(ROOT_DIR, 'README.md');

export const WORK_AREAS_PATH = path.join(ROOT_DIR, 'WORK_AREAS.md');

export const CONFIG_FILE = path.join(os.homedir(), '.agent-skills.json');

export const SKILL_META_FILE = '.skill-meta.json';

export const MAX_SKILL_SIZE = 50 * 1024 * 1024;

export const SCOPES = {
  global: path.join(os.homedir(), '.claude', 'skills'),
  project: path.join(process.cwd(), '.agents', 'skills'),
};

export const LEGACY_AGENTS = {
  cursor: path.join(process.cwd(), '.cursor', 'skills'),
  amp: path.join(os.homedir(), '.amp', 'skills'),
  vscode: path.join(process.cwd(), '.github', 'skills'),
  copilot: path.join(process.cwd(), '.github', 'skills'),
  project: path.join(process.cwd(), '.skills'),
  goose: path.join(os.homedir(), '.config', 'goose', 'skills'),
  opencode: path.join(os.homedir(), '.config', 'opencode', 'skill'),
  codex: path.join(os.homedir(), '.codex', 'skills'),
  letta: path.join(os.homedir(), '.letta', 'skills'),
  kilocode: path.join(os.homedir(), '.kilocode', 'skills'),
  rovo: path.join(os.homedir(), '.rovo', 'skills'),
  gemini: path.join(os.homedir(), '.gemini', 'skills'),
};

export const AGENT_PATHS = {
  claude: SCOPES.global,
  ...LEGACY_AGENTS,
};
