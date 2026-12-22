import readline from 'node:readline';

import { ensureRequiredPlacement } from '../catalog/mutations.js';
import { getWorkAreas } from '../catalog/skill.js';
import { loadSkillsJson } from '../library/active.js';
import { colors } from './colors.js';
import { isInteractiveTerminal, log } from './output.js';

const EDITORIAL_PROMPTS = {
  workArea: 'Shelf id',
  branch: 'Branch',
  whyHere: 'Why it belongs',
  category: 'Category',
  tags: 'Tags (comma-separated)',
  labels: 'Labels (comma-separated)',
  collections: 'Collections (comma-separated)',
  notes: 'Notes',
  trust: 'Trust',
};

function createPromptInterface() {
  return readline.createInterface({ input: process.stdin, output: process.stdout });
}

function ask(rl, question) {
  return new Promise((resolve) => {
    rl.question(`${question}: `, (answer) => resolve(answer.trim()));
  });
}

async function askWithDefault(rl, label, value) {
  const current = Array.isArray(value) ? value.join(', ') : String(value || '');
  const answer = await ask(rl, current ? `${label} [${current}]` : label);
  return answer || current.trim();
}

export async function promptConfirm(label, defaultYes = true) {
  if (!isInteractiveTerminal()) return defaultYes;

  const rl = createPromptInterface();
  const answer = (await ask(rl, `${label} ${defaultYes ? '[Y/n]' : '[y/N]'}`)).toLowerCase();
  rl.close();
  return answer ? answer === 'y' || answer === 'yes' : defaultYes;
}

/** Return the fields as they are when the placement is complete, and otherwise ask for all of them. */
export async function promptForEditorialFields(initialFields, { command, title, skillName, sourceLabel }) {
  const catalog = loadSkillsJson();
  if (ensureRequiredPlacement(initialFields, catalog).length === 0) return initialFields;

  if (!isInteractiveTerminal()) {
    throw new Error(`${command} requires --area, --branch, and --why when not running in a TTY`);
  }

  log(`\n${colors.bold}${title}${colors.reset}`);
  log(`${colors.dim}${skillName} from ${sourceLabel}${colors.reset}`);
  const shelves = getWorkAreas(catalog).map((area) => `${area.id} (${area.title})`);
  if (shelves.length > 0) log(`${colors.dim}Shelves: ${shelves.join(', ')}${colors.reset}\n`);

  const fields = { ...initialFields };
  const rl = createPromptInterface();
  try {
    for (const [field, label] of Object.entries(EDITORIAL_PROMPTS)) {
      fields[field] = await askWithDefault(rl, label, fields[field]);
    }
    if (!fields.description) fields.description = await ask(rl, 'Description override (optional)');
  } finally {
    rl.close();
  }

  const errors = ensureRequiredPlacement(fields, catalog);
  if (errors.length > 0) throw new Error(errors.join('; '));
  return fields;
}
