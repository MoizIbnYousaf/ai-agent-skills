import { getCollectionStartHere, getCollections } from '../catalog/collections.js';
import { buildInstallStateIndex, getInstallState } from '../install/state.js';
import { loadSkillsJson } from '../library/active.js';
import { colors } from '../ui/colors.js';
import { DEFAULT_COLLECTIONS_JSON_FIELDS } from '../ui/fields.js';
import { isJsonOutput, log, warn } from '../ui/output.js';
import { emitPage, selectPage } from './read-json.js';

export function showCollections(options = {}) {
  const installStateIndex = buildInstallStateIndex();
  const collections = getCollections(loadSkillsJson()).map((collection) =>
    summarizeCollection(collection, installStateIndex),
  );

  if (isJsonOutput()) {
    const page = selectPage(collections, (collection) => collection, {
      ...options,
      fields: options.fields ?? DEFAULT_COLLECTIONS_JSON_FIELDS,
    });
    emitPage('collections', page.counts, 'collection', page.items);
    return;
  }

  if (collections.length === 0) {
    warn('No curated collections found in skills.json');
    return;
  }

  log(`\n${colors.bold}Curated Collections${colors.reset} (${collections.length} total)\n`);
  log(
    `${colors.dim}These are curated sets layered on top of the main work-area shelves. Some are starter stacks; some are full installable packs.${colors.reset}\n`,
  );
  collections.forEach(printCollection);
}

function summarizeCollection(collection, installStateIndex) {
  const { id, title, description, skills } = collection;
  return {
    id,
    title,
    description,
    skillCount: skills.length,
    installedCount: skills.filter((name) => getInstallState(installStateIndex, name).installed).length,
    startHere: getCollectionStartHere(collection),
    skills,
  };
}

function printCollection({ id, title, description, skillCount, installedCount, startHere, skills }) {
  const sample = `${skills.slice(0, 4).join(', ')}${skillCount > 4 ? ', ...' : ''}`;

  log(`${colors.blue}${colors.bold}${title}${colors.reset} ${colors.dim}[${id}]${colors.reset}`);
  log(`  ${colors.dim}${description}${colors.reset}`);
  log(`  ${colors.dim}Start here:${colors.reset} ${startHere.join(', ')}`);
  log(`  ${colors.green}${skillCount} skills${colors.reset} · ${installedCount} installed · ${sample}`);
  log(`  ${colors.dim}npx ai-agent-skills list --collection ${id}${colors.reset}\n`);
  log(`  ${colors.dim}npx ai-agent-skills install --collection ${id} -p${colors.reset}\n`);
}
