import fs from 'node:fs';
import path from 'node:path';

import { findSkillByName, loadCatalogData } from '../catalog/data.js';
import { buildHouseCatalogEntry, commitCatalogData, currentCatalogTimestamp } from '../catalog/mutations.js';
import { getWorkAreas } from '../catalog/skill.js';
import { requireWorkspaceContext, slugifyLibraryName } from '../library/active.js';
import { copySkillIntoLibrary } from '../library/copy-skill.js';
import {
  buildImportedWhyHere,
  classifyImportedSkill,
  countNamePrefixes,
  discoverImportCandidates,
  getFallbackWorkArea,
  inferImportedBranch,
} from '../library/import.js';
import { colors } from '../ui/colors.js';
import { isJsonOutput, log, setJsonResultData } from '../ui/output.js';

const MAX_LISTED_PROBLEMS = 10;
const MAX_SUGGESTED_AREAS = 4;

export function importWorkspaceSkills(importPath = null, options = {}) {
  const context = options.context || requireWorkspaceContext('import');
  if (!context) {
    log(
      `${colors.dim}Hint: run npx ai-agent-skills init-library . --import from the root of an existing skill repo.${colors.reset}`,
    );
    return false;
  }

  const importRoot = path.resolve(importPath || context.rootDir);
  if (!fs.existsSync(importRoot)) throw new Error(`Import path not found: ${importRoot}`);

  const catalog = loadCatalogData(context);
  const plan = planImport(importRoot, { catalog, context, autoClassify: options.autoClassify });
  const { imported, copyFailures } = options.dryRun
    ? { imported: plan.items, copyFailures: [] }
    : applyImport(plan, { catalog, context, preserveWorkAreas: options.preserveWorkAreas });

  if (copyFailures.length > 0) process.exitCode = 1;
  const summary = summarizeImport(plan, imported, copyFailures);
  if (isJsonOutput()) setJsonResultData(summary);
  else printImportSummary(summary, options.dryRun);
  return true;
}

function planImport(importRoot, { catalog, context, autoClassify }) {
  const discovery = discoverImportCandidates(importRoot);
  const inPlace = importRoot === context.rootDir;
  const workAreas = getWorkAreas(catalog);
  const prefixCounts = countNamePrefixes(discovery.discovered);
  const items = [];
  const conflicts = [];

  for (const candidate of discovery.discovered) {
    const reason = findConflict(candidate.name, { catalog, context, inPlace });
    if (reason) {
      conflicts.push({ name: candidate.name, path: candidate.relativeDir, reason });
      continue;
    }

    const classifiedArea = autoClassify ? classifyImportedSkill(candidate, workAreas) : null;
    const placement = {
      workArea: classifiedArea || getFallbackWorkArea(workAreas),
      needsCuration: !classifiedArea,
    };
    const branch = inferImportedBranch(candidate.name, placement.workArea, prefixCounts);
    const location = inPlace
      ? { path: candidate.relativeDir, note: `Imported in place from ${candidate.relativeDir}.` }
      : {
          path: `skills/${candidate.name}`,
          note: `Copied from ${path.join(importRoot, candidate.relativeDir)}.`,
        };
    items.push({
      candidate,
      needsCuration: placement.needsCuration,
      entry: buildImportedEntry(candidate, { ...placement, branch, location, catalog, context }),
    });
  }

  return { importRoot, inPlace, discovery, items, conflicts };
}

function findConflict(skillName, { catalog, context, inPlace }) {
  if (findSkillByName(catalog, skillName)) return 'Skill already exists in the workspace catalog.';
  if (!inPlace && fs.existsSync(path.join(context.skillsDir, skillName))) {
    return `Destination already exists at skills/${skillName}.`;
  }
  return null;
}

function buildImportedEntry(candidate, { workArea, needsCuration, branch, location, catalog, context }) {
  const { author, license, tags } = candidate.frontmatter;
  return buildHouseCatalogEntry(
    {
      name: candidate.name,
      description: candidate.description,
      category: 'development',
      workArea,
      branch,
      author: author || 'workspace',
      source:
        catalog.librarySlug || slugifyLibraryName(catalog.libraryName || path.basename(context.rootDir)),
      license,
      path: location.path,
      tags: Array.isArray(tags) ? tags : [],
      origin: 'authored',
      trust: 'listed',
      syncMode: 'authored',
      whyHere: buildImportedWhyHere(candidate, { workArea, needsCuration }),
      notes: needsCuration ? `${location.note} Needs work area review.` : location.note,
      labels: needsCuration ? ['imported', 'needs-curation'] : ['imported'],
    },
    catalog,
  );
}

/** Copy the planned skills, then catalog the ones that arrived. A catalog failure removes every copy. */
function applyImport({ items, inPlace }, { catalog, context, preserveWorkAreas }) {
  const copiedDirs = [];
  const copyFailures = [];
  const imported = items.filter(({ candidate, entry }) => {
    if (inPlace) return true;
    try {
      copiedDirs.push(copySkillIntoLibrary(candidate.dirPath, entry.name, context));
      return true;
    } catch (cause) {
      copyFailures.push({ path: candidate.relativeDir, reason: `Copy failed: ${cause.message}` });
      return false;
    }
  });
  if (imported.length === 0) return { imported, copyFailures };

  try {
    commitCatalogData(
      {
        ...catalog,
        updated: currentCatalogTimestamp(),
        skills: [...catalog.skills, ...imported.map(({ entry }) => entry)],
      },
      context,
      { preserveWorkAreas },
    );
  } catch (cause) {
    for (const dir of copiedDirs) fs.rmSync(dir, { recursive: true, force: true });
    throw cause;
  }
  return { imported, copyFailures };
}

function summarizeImport({ importRoot, inPlace, discovery, conflicts }, importedItems, copyFailures) {
  const { discovered, skippedInvalidNames } = discovery;
  const skippedDuplicates = [...discovery.skippedDuplicates, ...conflicts];
  const skipped = [...skippedInvalidNames, ...skippedDuplicates];
  const failures = [...discovery.failures, ...copyFailures];
  const imported = importedItems.map(({ entry, needsCuration }) => ({
    name: entry.name,
    path: entry.path,
    workArea: entry.workArea,
    copied: !inPlace,
    autoClassified: !needsCuration,
    needsCuration,
  }));
  const needsCuration = imported.filter((skill) => skill.needsCuration);

  return {
    command: 'import',
    rootDir: importRoot,
    discoveredCount:
      discovered.length +
      discovery.skippedDuplicates.length +
      skippedInvalidNames.length +
      discovery.failures.length,
    importedCount: imported.length,
    copiedCount: inPlace ? 0 : imported.length,
    inPlaceCount: inPlace ? imported.length : 0,
    autoClassifiedCount: imported.length - needsCuration.length,
    fallbackWorkflowCount: needsCuration.filter((skill) => skill.workArea === 'workflow').length,
    needsCurationCount: needsCuration.length,
    skippedInvalidNameCount: skippedInvalidNames.length,
    skippedDuplicateCount: skippedDuplicates.length,
    failedCount: failures.length,
    distribution: countByWorkArea(imported),
    imported,
    skipped,
    skippedInvalidNames,
    skippedDuplicates,
    failures,
    skippedCount: skipped.length,
  };
}

function countByWorkArea(skills) {
  const counts = {};
  for (const { workArea } of skills) counts[workArea] = (counts[workArea] || 0) + 1;
  return counts;
}

function printImportSummary(summary, dryRun) {
  if (dryRun) log(`\n${colors.bold}Dry Run${colors.reset} (no changes made)\n`);

  log(`${colors.bold}Import Summary${colors.reset}`);
  log(`  Root: ${summary.rootDir}`);
  log(`  Discovered: ${summary.discoveredCount}`);
  log(`  Imported: ${summary.importedCount}`);
  log(`  Copied: ${summary.copiedCount}`);
  log(`  In place: ${summary.inPlaceCount}`);
  log(`  Auto-classified: ${summary.autoClassifiedCount}`);
  log(`  Workflow fallback: ${summary.fallbackWorkflowCount}`);
  log(`  Needs curation: ${summary.needsCurationCount}`);
  log(`  Skipped invalid names: ${summary.skippedInvalidNameCount}`);
  log(`  Skipped duplicates: ${summary.skippedDuplicateCount}`);
  log(`  Failed: ${summary.failedCount}`);

  const areaCounts = Object.entries(summary.distribution).map(([workArea, count]) => `${workArea}=${count}`);
  if (areaCounts.length > 0) log(`  Work areas: ${areaCounts.join(', ')}`);
  if (summary.fallbackWorkflowCount > 0) {
    log(
      `  ${colors.dim}${summary.fallbackWorkflowCount} skill(s) were assigned to workflow as a fallback and still need review.${colors.reset}`,
    );
  }

  printProblems('Skipped Invalid Names', summary.skippedInvalidNames, colors.yellow);
  printProblems('Skipped Duplicates', summary.skippedDuplicates, colors.yellow);
  printProblems('Failed', summary.failures, colors.red);
  if (summary.importedCount > 0) printNextSteps(summary);
}

function printProblems(title, problems, color) {
  if (problems.length === 0) return;
  log(`\n${colors.bold}${title}${colors.reset}`);
  for (const problem of problems.slice(0, MAX_LISTED_PROBLEMS)) {
    const label = problem.name || problem.path;
    log(`  ${color}${label}${colors.reset} ${colors.dim}- ${problem.reason}${colors.reset}`);
  }
  const hidden = problems.length - MAX_LISTED_PROBLEMS;
  if (hidden > 0) log(`  ${colors.dim}...and ${hidden} more${colors.reset}`);
}

function printNextSteps({ distribution, imported }) {
  log(`\n${colors.bold}Next steps${colors.reset}`);
  for (const areaId of Object.keys(distribution).slice(0, MAX_SUGGESTED_AREAS)) {
    log(`  npx ai-agent-skills list --area ${areaId}`);
  }
  log('  npx ai-agent-skills browse');
  const unplaced = imported.find((skill) => skill.needsCuration);
  if (unplaced) {
    log(
      `  npx ai-agent-skills curate ${unplaced.name} --area <shelf> --branch "<branch>" --why "<why it belongs>"`,
    );
  }
}
