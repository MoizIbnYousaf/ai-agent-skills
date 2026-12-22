import { TRUST_LEVELS } from '../catalog/data.js';
import { ensureRequiredPlacement } from '../catalog/mutations.js';
import { getWorkAreas } from '../catalog/skill.js';
import { loadSkillsJson } from '../library/active.js';
import { colors } from './colors.js';
import { isInteractiveTerminal, isJsonOutput, log } from './output.js';

const EDITORIAL_PROMPTS = {
  workArea: 'Shelf',
  branch: 'Branch',
  whyHere: 'Why it belongs',
  category: 'Category',
  tags: 'Tags (comma-separated)',
  labels: 'Labels (comma-separated)',
  collections: 'Collections (comma-separated)',
  notes: 'Notes',
  trust: 'Trust',
};

/** Only a question in a terminal needs these, so no other command waits for them. */
const loadPrompts = () => import('../../vendor/tui/prompt.js');

/** Escape and ctrl+c answer null. Then the command stops before it changes anything. */
function requireAnswer(answer) {
  if (answer === null) throw new Error('Canceled. Nothing was changed.');
  return answer;
}

/** Where questions are drawn. Standard output belongs to the JSON when that was asked for. */
const getOutput = () => (isJsonOutput() ? process.stderr : process.stdout);

/** A line of text. Enter on nothing keeps the value that is there. */
async function ask(message, value = '') {
  const { text } = await loadPrompts();
  const defaultValue = [value || ''].flat().join(', ').trim();
  const answer = await text({ message, defaultValue, placeholder: defaultValue, output: getOutput() });
  return requireAnswer(answer).trim();
}

async function choose(message, items, value) {
  const { select } = await loadPrompts();
  return requireAnswer(
    await select({ message, items, defaultValue: value || items[0].value, output: getOutput() }),
  );
}

export async function promptConfirm(message, defaultValue = true) {
  if (!isInteractiveTerminal()) return defaultValue;
  const { confirm } = await loadPrompts();
  return Boolean(await confirm({ message, defaultValue, output: getOutput() }));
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
  const shelves = getWorkAreas(catalog).map(({ id, title: label }) => ({ value: id, label }));
  const choices = {
    ...(shelves.length > 0 ? { workArea: shelves } : {}),
    trust: TRUST_LEVELS.map((level) => ({ value: level, label: level })),
  };

  const fields = { ...initialFields };
  for (const [field, label] of Object.entries(EDITORIAL_PROMPTS)) {
    fields[field] = choices[field]
      ? await choose(label, choices[field], fields[field])
      : await ask(label, fields[field]);
  }
  if (!fields.description) fields.description = await ask('Description, or enter to keep its own');

  const errors = ensureRequiredPlacement(fields, catalog);
  if (errors.length > 0) throw new Error(errors.join('; '));
  return fields;
}
