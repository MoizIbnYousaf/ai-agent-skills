import { installCatalogSkill, installCollection } from '../install/plan.js';
import { installFromSource } from '../install/source.js';
import { UNIVERSAL_DEFAULT_AGENTS, resolveInstallPath, resolveManagedTargets } from '../install/targets.js';
import { getActiveLibraryContext, setActiveLibraryContext } from '../library/active.js';
import { getBundledLibraryContext } from '../library/context.js';
import { normalizeAreasFlag } from '../library/templates.js';
import { VERSION } from '../package-info.js';
import { AGENT_PATHS } from '../paths.js';
import { parseSource } from '../sources/parse.js';
import { colors } from '../ui/colors.js';
import { resolveReadJsonOptions } from '../ui/fields.js';
import { emitActionableError, error, isJsonOutput, log, setJsonResultData } from '../ui/output.js';
import { addSkillToWorkspace } from './add.js';
import { browseLibrary, serveBrowser } from './browse.js';
import { buildDocs } from './build-docs.js';
import { catalogSkills } from './catalog.js';
import { checkSkills } from './check.js';
import { showCollections } from './collections.js';
import { setConfig, showConfig } from './config.js';
import { runCurateCommand } from './curate.js';
import { runDoctor } from './doctor.js';
import { showHelp } from './help.js';
import { importWorkspaceSkills } from './import.js';
import { showInfo } from './info.js';
import { initLibrary } from './init-library.js';
import { initSkill } from './init.js';
import { emitInstalledSkillsJson, emitListJson, listInstalledSkillsInPath, listSkills } from './list.js';
import {
  buildCurateParsed,
  buildWorkspaceMutationOptions,
  getPayloadValue,
  mergeMutationBoolean,
  resolveMutationSource,
} from './payload.js';
import { showPreview } from './preview.js';
import { MKTG_SHORTCUT, SWIFT_SHORTCUT, getCommandDefinition } from './registry.js';
import { emitSchemaHelp } from './schema/index.js';
import { emitSearchJson, searchSkills } from './search.js';
import { updateAllSkillsInPath, updateSkillInPath } from './sync.js';
import { uninstallSkillFromPath } from './uninstall.js';
import { runValidate } from './validate.js';
import { vendorSkill } from './vendor.js';

/** One entry per canonical command name. Aliases are resolved before lookup. */
export const handlers = {
  browse: ({ parsed }) => browseLibrary(parsed),
  mcp: () => serveBrowser(),
  [SWIFT_SHORTCUT]: ({ parsed }) => installShortcut('swift-agent-skills', parsed),
  [MKTG_SHORTCUT]: ({ parsed }) => installShortcut('mktg', parsed),
  list,
  collections,
  install,
  add,
  uninstall,
  sync,
  search,
  info,
  preview,
  catalog,
  curate,
  vendor,
  check: ({ parsed }) => checkSkills(parsed.scope),
  doctor: ({ parsed }) => runDoctor(parsed.explicitAgent ? parsed.agents : Object.keys(AGENT_PATHS)),
  validate: ({ parsed }) => runValidate(parsed.param),
  init: ({ parsed }) => initSkill(parsed.param, { dryRun: parsed.dryRun }),
  'init-library': initializeLibrary,
  import: ({ parsed }) =>
    importWorkspaceSkills(parsed.param || null, {
      autoClassify: parsed.autoClassify,
      dryRun: parsed.dryRun,
    }),
  'build-docs': ({ parsed }) => buildDocs({ dryRun: parsed.dryRun }),
  config,
  help,
  describe,
  version,
};

/** Shortcuts always read the bundled library, even inside someone's workspace. */
async function installShortcut(collectionId, parsed) {
  const previousContext = getActiveLibraryContext();
  setActiveLibraryContext(getBundledLibraryContext());
  try {
    if (parsed.listMode) {
      listSkills(parsed.category, parsed.tags, collectionId, parsed.workArea);
      return;
    }
    const targets = resolveInstallPath(parsed, { defaultAgents: UNIVERSAL_DEFAULT_AGENTS });
    await installCollection(collectionId, targets, parsed);
  } finally {
    setActiveLibraryContext(previousContext);
  }
}

function list({ parsed }) {
  const { category, tags, collection, workArea } = parsed;

  if (parsed.installed) {
    const targets = resolveManagedTargets(parsed);
    if (isJsonOutput()) {
      emitInstalledSkillsJson(targets);
      return;
    }
    targets.forEach((target, index) => {
      if (index > 0) log('');
      listInstalledSkillsInPath(target.path, target.label);
    });
    return;
  }

  if (!isJsonOutput()) {
    listSkills(category, tags, collection, workArea);
    return;
  }
  const options = resolveReadJsonOptions(parsed, 'list');
  if (options) emitListJson(category, tags, collection, workArea, options);
}

function collections({ parsed }) {
  if (!isJsonOutput()) {
    showCollections();
    return;
  }
  const options = resolveReadJsonOptions(parsed, 'collections');
  if (options) showCollections(options);
}

async function install({ parsed }) {
  const { param, collection } = parsed;
  if (!param && !collection) {
    usage('Please specify a skill name, collection, GitHub repo, or local path.', [
      'install <source> [-p]',
      'install --collection <id> [-p]',
    ]);
    return;
  }

  const targets = resolveInstallPath(parsed);
  let readOptions;
  if (parsed.listMode && isJsonOutput()) {
    readOptions = resolveReadJsonOptions(parsed, 'install --list');
    if (!readOptions) return;
  }

  if (!param) {
    await installCollection(collection, targets, parsed);
    return;
  }

  if (parseSource(param).type !== 'catalog') {
    await installFromSource(param, { ...parsed, targets, collectionId: collection, readOptions });
    return;
  }

  if (collection) {
    emitActionableError(
      'Cannot combine --collection with a local catalog skill name.',
      'Use either `install --collection <id>` for the active library, or `install <source> --collection <id>` for a shared library source.',
      { code: 'INVALID_FLAGS' },
    );
    process.exitCode = 1;
    return;
  }

  await installCatalogSkill(param, targets, parsed);
}

async function add({ parsed, payload }) {
  const source = resolveMutationSource(parsed.param, payload, { allowNameFallback: true });
  if (!source) {
    usage('Please specify a bundled skill name, GitHub repo, git URL, or local path.', [
      'add <source>',
      'add <catalog-skill-name> --area <shelf> --branch <branch> --why "Why it belongs."',
    ]);
    return;
  }
  await addSkillToWorkspace(source, buildWorkspaceMutationOptions(parsed, payload));
}

function uninstall({ parsed, payload }) {
  const name = parsed.param || getPayloadValue(payload, 'name');
  if (!name) {
    usage('Please specify a skill name.', ['uninstall <name> [--agents claude,cursor]']);
    return;
  }
  const dryRun = mergeMutationBoolean(parsed.dryRun, payload, 'dryRun');
  const results = resolveManagedTargets(parsed).map((target) =>
    uninstallSkillFromPath(name, target.path, target.label, dryRun),
  );
  if (results.includes(false)) process.exitCode = 1;
}

function sync({ parsed }) {
  if (!parsed.all && !parsed.param) {
    usage('Please specify a skill name or use --all.', [
      'sync <name> [--agents claude,cursor]',
      'sync --all [--agents claude,cursor]',
    ]);
    return;
  }
  const results = resolveManagedTargets(parsed).map(({ path, label }) =>
    parsed.all
      ? updateAllSkillsInPath(path, label, parsed.dryRun)
      : updateSkillInPath(parsed.param, path, label, parsed.dryRun),
  );
  if (results.includes(false)) process.exitCode = 1;
}

function search({ parsed }) {
  const { param: query, category, collection, workArea } = parsed;
  if (!query) {
    usage('Please specify a search query.', ['search <query>']);
    return;
  }
  if (!isJsonOutput()) {
    searchSkills(query, category, collection, workArea);
    return;
  }
  const options = resolveReadJsonOptions(parsed, 'search');
  if (options) emitSearchJson(query, category, collection, workArea, options);
}

function info({ parsed }) {
  if (parsed.param) showInfo(parsed.param, { fields: parsed.fields });
  else usage('Please specify a skill name.', ['info <skill-name>']);
}

function preview({ parsed }) {
  if (parsed.param) showPreview(parsed.param, { fields: parsed.fields });
  else usage('Please specify a skill name.', ['preview <skill-name>']);
}

async function catalog({ parsed, payload }) {
  const source = resolveMutationSource(parsed.param, payload);
  if (!source) {
    error('Provide a source: npx ai-agent-skills catalog owner/repo');
    examples([
      'catalog openai/skills --list',
      'catalog openai/skills --skill linear --area workflow --branch Linear --why "I use it for issue triage."',
    ]);
    process.exitCode = 1;
    return;
  }
  await catalogSkills(source, buildWorkspaceMutationOptions(parsed, payload));
}

function curate({ parsed, payload }) {
  runCurateCommand(parsed.param || getPayloadValue(payload, 'name'), buildCurateParsed(parsed, payload));
}

async function vendor({ parsed, payload }) {
  const source = resolveMutationSource(parsed.param, payload);
  if (!source) {
    error('Provide a source: npx ai-agent-skills vendor <repo-or-path>');
    examples([
      'vendor ~/repo --skill my-skill --area frontend --branch React --why "I want a maintained house copy."',
      'vendor openai/skills --list',
    ]);
    process.exitCode = 1;
    return;
  }
  await vendorSkill(source, buildWorkspaceMutationOptions(parsed, payload));
}

function initializeLibrary({ parsed, payload }) {
  initLibrary(parsed.param || getPayloadValue(payload, 'name'), {
    workAreas: getPayloadValue(payload, 'workAreas') || normalizeAreasFlag(parsed.workAreas),
    collections: getPayloadValue(payload, 'collections'),
    importMode: mergeMutationBoolean(parsed.importMode, payload, 'import'),
    autoClassify: mergeMutationBoolean(parsed.autoClassify, payload, 'autoClassify'),
    importPath: getPayloadValue(payload, 'importPath') || null,
    dryRun: mergeMutationBoolean(parsed.dryRun, payload, 'dryRun'),
  });
}

function config({ argv }) {
  const settings = [];
  for (let i = 1; i < argv.length; i++) {
    if (argv[i] === '--format') i++;
    else if (argv[i] !== '--json') settings.push(argv[i]);
  }

  if (settings.length === 0) {
    showConfig();
    return;
  }
  const words = settings.flatMap((word) => word.split(/(?<=^--[A-Za-z-]+)=/));
  for (let i = 0; i < words.length; i += 2) {
    const [flag, value] = words.slice(i, i + 2);
    if (!flag.startsWith('--') || value === undefined) {
      usage(`Cannot read this setting: ${[flag, value].filter(Boolean).join(' ')}`, [
        'config --agents claude,cursor',
      ]);
      return;
    }
    if (!setConfig(flag.slice(2), value)) {
      process.exitCode = 1;
      return;
    }
  }
}

function help({ parsed }) {
  if (!parsed.json && parsed.format !== 'json') showHelp();
  else if (!parsed.param) emitSchemaHelp(null);
  else describe({ parsed });
}

function describe({ parsed }) {
  if (!parsed.param) {
    usage('Please specify a command name.', ['describe <command>']);
  } else if (!getCommandDefinition(parsed.param)) {
    error(`Unknown command: ${parsed.param}`);
    process.exitCode = 1;
  } else {
    emitSchemaHelp(parsed.param);
  }
}

function version() {
  if (isJsonOutput()) setJsonResultData({ version: VERSION });
  else log(`ai-agent-skills v${VERSION}`);
}

function usage(message, forms) {
  error(message);
  forms.forEach((form, index) => log(`${index === 0 ? 'Usage:' : '      '} npx ai-agent-skills ${form}`));
  process.exitCode = 1;
}

function examples(commands) {
  log(`\n${colors.dim}Examples:${colors.reset}`);
  for (const command of commands) log(`  npx ai-agent-skills ${command}`);
}
