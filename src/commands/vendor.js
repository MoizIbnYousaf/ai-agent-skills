import fs from 'node:fs';
import path from 'node:path';

import { findSkillByName, loadCatalogData } from '../catalog/data.js';
import {
  addHouseSkillEntry,
  buildHouseCatalogEntry,
  ensureCollectionIdsExist,
} from '../catalog/mutations.js';
import { buildSourceUrl, getSourceLabel } from '../install/provenance.js';
import { requireEditableLibraryContext } from '../library/active.js';
import { copySkillIntoLibrary } from '../library/copy-skill.js';
import { validateSkillName } from '../security/input.js';
import { openSource } from '../sources/discover.js';
import { parseSource, sanitizeGitUrl } from '../sources/parse.js';
import { colors } from '../ui/colors.js';
import { error, info, log, success } from '../ui/output.js';
import { promptForEditorialFields } from '../ui/prompts.js';
import { emitNewEntryDryRun, formatPlacement, getEditorialFields } from './catalog-entry.js';
import { printSourceSkills, selectSourceSkill } from './source-skills.js';

export async function vendorSkill(source, options = {}) {
  const context = requireEditableLibraryContext('vendor');
  if (!context) return false;

  const parsed = { ...parseSource(source), ...(options.ref && { ref: options.ref }) };
  if (parsed.type === 'catalog') {
    throw new Error('Vendor requires an upstream repo, git URL, or local path.');
  }
  if (!options.list && !options.skillFilter) {
    throw new Error('Vendor requires --skill <name> (or use --list to browse the source first).');
  }

  if (parsed.type !== 'local') info(`Preparing ${sanitizeGitUrl(source)}...`);
  const { skills: discovered } = openSource(source, { parsed });
  if (discovered.length === 0) {
    error('No skills found in source.');
    process.exitCode = 1;
    return false;
  }

  if (options.list) {
    printSourceSkills(source, discovered);
    return true;
  }

  const skill = selectSourceSkill(discovered, options.skillFilter);
  if (!skill) return false;
  validateSkillName(skill.name);

  const fields = await promptForEditorialFields(getEditorialFields(options, skill), {
    command: 'vendor',
    title: 'Create house copy',
    skillName: skill.name,
    sourceLabel: getSourceLabel(parsed),
  });

  const catalog = loadCatalogData(context);
  if (findSkillByName(catalog, skill.name)) {
    throw new Error(`Skill "${skill.name}" already exists in the catalog`);
  }
  const collectionIds = ensureCollectionIdsExist(fields.collections, catalog, context);
  const entry = buildVendoredEntry({ skill, parsed, fields, catalog });
  if (fs.existsSync(path.join(context.skillsDir, entry.name))) {
    throw new Error(`Folder skills/${entry.name}/ already exists`);
  }

  if (options.dryRun) {
    emitNewEntryDryRun('vendor', `Copy ${skill.dir} to ${entry.path}`, entry, collectionIds);
    return true;
  }

  const destDir = copySkillIntoLibrary(skill.dir, entry.name, context);
  try {
    addHouseSkillEntry(entry, collectionIds, context);
  } catch (cause) {
    fs.rmSync(destDir, { recursive: true, force: true });
    throw cause;
  }

  success(`Vendored ${entry.name} as a house copy`);
  log(`${colors.dim}${formatPlacement(entry)}${colors.reset}`);
  return true;
}

function buildVendoredEntry({ skill, parsed, fields, catalog }) {
  return buildHouseCatalogEntry(
    {
      name: skill.name,
      description: fields.description,
      category: fields.category,
      workArea: fields.workArea,
      branch: fields.branch,
      author: skill.frontmatter.author || parsed.owner,
      source: getSourceLabel(parsed),
      license: skill.frontmatter.license,
      tags: fields.tags,
      featured: fields.featured,
      trust: fields.trust,
      sourceUrl: parsed.type === 'github' ? buildSourceUrl(parsed, skill.relativeDir) : '',
      whyHere: fields.whyHere,
      lastVerified: fields.lastVerified,
      notes: fields.notes,
      labels: fields.labels,
    },
    catalog,
  );
}
