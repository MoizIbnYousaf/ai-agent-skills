import { findSkillByName } from '../catalog/data.js';
import {
  addUpstreamSkillFromDiscovery,
  buildUpstreamCatalogEntry,
  ensureCollectionIdsExist,
} from '../catalog/mutations.js';
import { buildRepoId } from '../install/provenance.js';
import { loadSkillsJson, requireEditableLibraryContext } from '../library/active.js';
import { validateSkillName } from '../security/input.js';
import { openSource } from '../sources/discover.js';
import { parseSource } from '../sources/parse.js';
import { colors } from '../ui/colors.js';
import { error, info, log, success, warn } from '../ui/output.js';
import { promptForEditorialFields } from '../ui/prompts.js';
import { emitNewEntryDryRun, formatPlacement, getEditorialFields } from './catalog-entry.js';
import { printSourceSkills, selectSourceSkill } from './source-skills.js';

const LISTED_DESCRIPTION_LENGTH = 90;

export async function catalogSkills(source, options = {}) {
  const context = requireEditableLibraryContext('catalog');
  if (!context) return false;

  const parsed = { ...parseSource(source), ...(options.ref && { ref: options.ref }) };
  if (parsed.type !== 'github') {
    throw new Error(
      'Catalog only accepts upstream GitHub repos. Use: npx ai-agent-skills catalog owner/repo --skill <name>',
    );
  }
  if (parsed.ref?.includes('/')) {
    // A GitHub link does not say where the branch name ends and the folder begins.
    throw new Error(`The catalog cannot point to "${parsed.ref}". Use a branch or tag without a slash.`);
  }
  if (!options.list && !options.skillFilter) {
    throw new Error(
      'Cataloging requires --skill <name>. Use --list to browse available upstream skills first.',
    );
  }

  info(`Discovering skills in ${source}...`);
  const { skills: discovered } = openSource(source, { parsed });
  if (discovered.length === 0) {
    error('No skills found in source.');
    process.exitCode = 1;
    return false;
  }

  const catalog = loadSkillsJson();
  if (options.list) {
    printSourceSkills(
      source,
      discovered.map((skill) => summarizeForListing(skill, catalog)),
    );
    return true;
  }

  const discoveredSkill = selectSourceSkill(discovered, options.skillFilter);
  if (!discoveredSkill) return false;

  if (findSkillByName(catalog, discoveredSkill.name)) {
    warn(`"${discoveredSkill.name}" is already in the catalog.`);
    process.exitCode = 1;
    return false;
  }
  validateSkillName(discoveredSkill.name);

  const repoId = buildRepoId(parsed);
  const fields = await promptForEditorialFields(getEditorialFields(options, discoveredSkill), {
    command: 'catalog',
    title: 'Add upstream skill to the library',
    skillName: discoveredSkill.name,
    sourceLabel: repoId,
  });
  const addition = { source, parsed, discoveredSkill, fields };

  if (options.dryRun) {
    const entry = buildUpstreamCatalogEntry({ ...addition, existingCatalog: catalog });
    const summary = `Catalog ${entry.name} from ${entry.source}`;
    emitNewEntryDryRun(
      'catalog',
      summary,
      entry,
      ensureCollectionIdsExist(fields.collections, catalog, context),
    );
    return true;
  }

  const { skills } = addUpstreamSkillFromDiscovery(addition, context);
  success(`Cataloged ${discoveredSkill.name}`);
  log(`${colors.dim}${formatPlacement(fields)} · ${repoId}${colors.reset}`);
  log(`${colors.dim}Library now holds ${skills.length} skills.${colors.reset}`);
  return true;
}

function summarizeForListing({ name, description }, catalog) {
  return {
    name,
    description: description.slice(0, LISTED_DESCRIPTION_LENGTH),
    note: findSkillByName(catalog, name) ? 'already in catalog' : null,
  };
}
