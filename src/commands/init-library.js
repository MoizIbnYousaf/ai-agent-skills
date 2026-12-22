import fs from 'node:fs';
import path from 'node:path';

import { renderGeneratedDocs } from '../catalog/docs.js';
import { slugifyLibraryName } from '../library/active.js';
import { createLibraryContext, isManagedWorkspaceRoot } from '../library/context.js';
import { discoverImportCandidates } from '../library/import.js';
import {
  createStarterLibraryData,
  ensureWorkspaceReadme,
  ensureWorkspaceWorkAreasFile,
} from '../library/templates.js';
import { sandboxOutputPath } from '../security/files.js';
import { colors } from '../ui/colors.js';
import { emitDryRunResult, error, info, log, setJsonResultData, success } from '../ui/output.js';
import { importWorkspaceSkills } from './import.js';

export function initLibrary(name, options = {}) {
  const requestedName = String(name || '').trim();
  if (!requestedName) {
    error('Please provide a workspace name.');
    log('Usage: npx ai-agent-skills init-library <name>');
    process.exitCode = 1;
    return false;
  }

  const library = resolveNewLibrary(requestedName);
  assertTargetIsFree(library);
  const starterData = createStarterLibraryData(library.libraryName, library.librarySlug, options);
  const importRoot = options.importMode ? path.resolve(options.importPath || library.targetDir) : null;

  if (options.dryRun) {
    emitInitDryRun(library, starterData, importRoot);
    return true;
  }

  const context = createLibraryContext(library.targetDir, 'workspace');
  const written = writeWorkspace(context, library, starterData);
  reportCreatedLibrary(context, library, starterData, written);

  if (!importRoot) return true;
  return importWorkspaceSkills(importRoot, {
    context,
    autoClassify: options.autoClassify,
    preserveWorkAreas: written.workAreasPreserved,
  });
}

/** `.` turns the current folder into a library; any other name becomes a new folder inside it. */
function resolveNewLibrary(requestedName) {
  const cwd = process.cwd();
  const inPlace = requestedName === '.';
  const libraryName = inPlace ? path.basename(cwd) : requestedName;
  const librarySlug = slugifyLibraryName(libraryName);
  if (!librarySlug) throw new Error('The workspace name needs at least one letter or number.');

  const targetDir = inPlace ? cwd : sandboxOutputPath(librarySlug, cwd);
  return { inPlace, targetDir, libraryName, librarySlug };
}

function assertTargetIsFree({ inPlace, targetDir }) {
  if (isManagedWorkspaceRoot(targetDir)) {
    throw new Error(`Workspace already initialized at ${targetDir}`);
  }
  if (fs.existsSync(path.join(targetDir, 'skills.json'))) {
    throw new Error(`Refusing to overwrite the skills.json in ${targetDir}`);
  }
  if (!inPlace && fs.existsSync(targetDir) && fs.readdirSync(targetDir).length > 0) {
    throw new Error(`Refusing to overwrite existing directory: ${targetDir}`);
  }
}

function emitInitDryRun({ inPlace, targetDir, libraryName, librarySlug }, starterData, importRoot) {
  const workAreas = starterData.workAreas.map((area) => area.id);
  const collections = starterData.collections.map((collection) => collection.id);
  const importCounts = importRoot ? countImportCandidates(importRoot) : null;

  const actions = [
    {
      type: 'create-workspace',
      target: inPlace ? `Initialize workspace in ${targetDir}` : `Create workspace ${librarySlug}`,
      detail: targetDir,
    },
    { type: 'seed-work-areas', target: 'Seed work areas', detail: workAreas.join(', ') },
    { type: 'seed-collections', target: 'Seed collections', detail: collections.join(', ') || 'none' },
  ];
  if (importCounts) {
    const { discovered, skipped, failed } = importCounts;
    actions.push({
      type: 'import-skills',
      target: `Import discovered skills from ${importRoot}`,
      detail: `${discovered} importable, ${skipped} skipped, ${failed} failed`,
    });
  }

  emitDryRunResult('init-library', actions, {
    command: 'init-library',
    libraryName,
    librarySlug,
    targetDir,
    workAreas,
    collections,
    import: importCounts,
  });
}

function countImportCandidates(rootDir) {
  const { discovered, skippedDuplicates, skippedInvalidNames, failures } = discoverImportCandidates(rootDir);
  return {
    rootDir,
    discovered: discovered.length,
    skipped: skippedDuplicates.length + skippedInvalidNames.length,
    failed: failures.length,
  };
}

function writeWorkspace(context, { libraryName, librarySlug }, starterData) {
  fs.mkdirSync(context.workspaceDir, { recursive: true });
  fs.mkdirSync(context.skillsDir, { recursive: true });
  const gitkeepPath = path.join(context.skillsDir, '.gitkeep');
  if (!fs.existsSync(gitkeepPath)) fs.writeFileSync(gitkeepPath, '');
  writeJson(context.workspaceConfigPath, { libraryName, librarySlug, mode: 'workspace' });
  writeJson(context.skillsJsonPath, starterData);

  const readme = ensureWorkspaceReadme(context, libraryName);
  const workAreas = ensureWorkspaceWorkAreasFile(context, starterData);
  if (workAreas.preserved) {
    // Creating WORK_AREAS.md also fills in the README. Keeping an existing one does not.
    fs.writeFileSync(context.readmePath, renderGeneratedDocs(starterData, { context }).readme);
  }
  return { readmeAppended: readme.appended, workAreasPreserved: workAreas.preserved };
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function reportCreatedLibrary(context, library, starterData, { readmeAppended, workAreasPreserved }) {
  const { inPlace, targetDir, libraryName, librarySlug } = library;
  setJsonResultData({
    libraryName,
    librarySlug,
    targetDir,
    files: {
      config: context.workspaceConfigPath,
      readme: context.readmePath,
      skillsJson: context.skillsJsonPath,
      workAreas: context.workAreasPath,
    },
    workAreas: starterData.workAreas.map((area) => area.id),
    import: null,
  });

  success(`Created library workspace: ${libraryName}`);
  info(`Path: ${targetDir}`);
  if (readmeAppended) {
    info('README.md already existed. Appended a managed-library section with generated markers.');
  }
  if (workAreasPreserved) {
    info(
      'WORK_AREAS.md already existed. Preserved it as-is; run build-docs later if you want to replace it.',
    );
  }

  log(`\n${colors.dim}Next steps:${colors.reset}`);
  if (!inPlace) {
    // Inside the new folder these would read the new, empty library.
    log('  npx ai-agent-skills list --area frontend');
    log('  npx ai-agent-skills search react-native');
    log(`  cd ${librarySlug}`);
  }
  log(
    '  npx ai-agent-skills add frontend-design --area frontend --branch Implementation --why "Anchors the frontend shelf with stronger UI craft and production-ready interface direction." --collection starter-pack',
  );
  log('  npx ai-agent-skills build-docs');
  log('  git init');
  log('  git add .');
  log('  git commit -m "Initialize skills library"');
  log(`  gh repo create <owner>/${librarySlug} --public --source=. --remote=origin --push`);
  log(`  npx ai-agent-skills install <owner>/${librarySlug} --collection starter-pack -p`);
}
