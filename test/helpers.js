import assert from 'node:assert/strict';
import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { renderGeneratedDocs } from '../src/catalog/docs.js';
import { createLibraryContext } from '../src/library/context.js';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));

// Installs default to the home folder, so every test process gets a throwaway one.
const TEST_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-agent-skills-home-'));
process.env.HOME = TEST_HOME;
process.env.USERPROFILE = TEST_HOME;
process.on('exit', () => fs.rmSync(TEST_HOME, { recursive: true, force: true }));

/** Everything a test needs to drive the CLI that lives in one checkout. */
function createCli(ROOT) {
  const CLI = path.join(ROOT, 'bin', 'cli.js');

  function runCommandResult(args, options = {}) {
    try {
      const stdout = execFileSync(process.execPath, [CLI, ...withDefaultFormat(args, options)], {
        encoding: 'utf8',
        cwd: options.cwd || ROOT,
        env: options.env || process.env,
        input: options.input,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      return { status: 0, stdout, stderr: '' };
    } catch (cause) {
      return { status: cause.status ?? 1, stdout: cause.stdout || '', stderr: cause.stderr || '' };
    }
  }

  function runArgsWithOptions(args, options) {
    const { stdout, stderr } = runCommandResult(args, options);
    return stdout || stderr;
  }

  function runModule(source) {
    return execFileSync(process.execPath, ['--input-type=module', '-e', source], {
      encoding: 'utf8',
      cwd: ROOT,
    });
  }

  return {
    ROOT,
    CLI,
    run: (command) =>
      runArgsWithOptions(command.match(/"[^"]*"|\S+/g).map((part) => part.replaceAll('"', ''))),
    runArgs: (args) => runArgsWithOptions(args),
    runArgsWithOptions,
    runCommandResult,
    runModule,
  };
}

export const { ROOT, CLI, run, runArgs, runArgsWithOptions, runCommandResult, runModule } =
  createCli(REPO_ROOT);

/** Copy the repository to a temp folder so a test file can change it freely. */
export function createRepoCopy() {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-agent-skills-')));
  copyProject(root, ['bin', 'src', 'skills', 'scripts', 'docs', 'skills.json', 'README.md', 'WORK_AREAS.md']);
  fs.mkdirSync(path.join(root, '.git')); // Marks it as the maintainer checkout.
  process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
  return createCli(root);
}

export function copyValidateFixtureFiles(root) {
  copyProject(root, ['src', 'scripts']);
}

function copyProject(root, entries) {
  for (const entry of [...entries, 'package.json']) {
    fs.cpSync(path.join(REPO_ROOT, entry), path.join(root, entry), { recursive: true });
  }
  fs.symlinkSync(path.join(REPO_ROOT, 'node_modules'), path.join(root, 'node_modules'), 'junction');
}

/** A temp folder that is removed when the test ends. */
export function createTempDir(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-agent-skills-test-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** Write a small skill into `dir`. */
export function writeSkill(dir, name, body = `Notes for ${name}.`) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'SKILL.md'),
    `---\nname: ${JSON.stringify(name)}\ndescription: Use when testing how skills are installed.\n---\n\n# Test skill\n\n${body}\n`,
  );
}

const CATALOG_FILES = ['skills.json', 'README.md', 'WORK_AREAS.md'];

export function snapshotCatalogFiles(root) {
  return CATALOG_FILES.map((file) => [path.join(root, file), fs.readFileSync(path.join(root, file), 'utf8')]);
}

export function restoreCatalogFiles(snapshot) {
  for (const [file, content] of snapshot) fs.writeFileSync(file, content);
}

export function assertContains(str, substr, message) {
  if (!str.includes(substr)) throw new Error(message || `Expected "${str}" to contain "${substr}"`);
}

export function assertNotContains(str, substr, message) {
  if (str.includes(substr)) throw new Error(message || `Expected "${str}" NOT to contain "${substr}"`);
}

export function parseJsonLines(output) {
  return String(output || '')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

export function withDefaultFormat(args, options = {}) {
  if (options.rawFormat) return args;
  if (args.includes('--format')) return args;
  if (args.includes('--json')) return args;
  return [...args, '--format', 'text'];
}

export function writeFixtureDocs(tmpDir, data) {
  const readmeTemplate = [
    '# Test Library',
    '',
    '<!-- GENERATED:library-stats:start -->',
    '<!-- GENERATED:library-stats:end -->',
    '',
    '<!-- GENERATED:shelf-table:start -->',
    '<!-- GENERATED:shelf-table:end -->',
    '',
    '<!-- GENERATED:collection-table:start -->',
    '<!-- GENERATED:collection-table:end -->',
    '',
    '<!-- GENERATED:source-table:start -->',
    '<!-- GENERATED:source-table:end -->',
    '',
  ].join('\n');
  const rendered = renderGeneratedDocs(data, {
    context: createLibraryContext(tmpDir, 'bundled'),
    readmeSource: readmeTemplate,
  });
  fs.writeFileSync(path.join(tmpDir, 'README.md'), rendered.readme);
  fs.writeFileSync(path.join(tmpDir, 'WORK_AREAS.md'), rendered.workAreas);
}

export function slugifyName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function createWorkspaceFixture(libraryName = 'Workspace Test') {
  const parentDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-workspace-'));
  const slug = slugifyName(libraryName);
  const result = runCommandResult(['init-library', libraryName], { cwd: parentDir });
  const workspaceDir = path.join(parentDir, slug);
  const nestedDir = path.join(workspaceDir, 'nested', 'deeper');
  fs.mkdirSync(nestedDir, { recursive: true });
  return {
    parentDir,
    workspaceDir,
    nestedDir,
    slug,
    result,
    cleanup() {
      fs.rmSync(parentDir, { recursive: true, force: true });
    },
  };
}

export function seedWorkspaceCatalog(workspaceDir) {
  const skillsJsonPath = path.join(workspaceDir, 'skills.json');
  const skillsDir = path.join(workspaceDir, 'skills');
  const skillName = 'local-skill';
  const data = JSON.parse(fs.readFileSync(skillsJsonPath, 'utf8'));
  data.collections = [
    {
      id: 'workspace-pack',
      title: 'Workspace Pack',
      description: 'A starter pack for this workspace.',
      skills: [skillName],
    },
  ];
  data.skills = [
    {
      name: skillName,
      description: 'Use when testing workspace library behavior.',
      category: 'development',
      workArea: 'frontend',
      branch: 'Testing',
      author: 'workspace',
      source: 'example/workspace-library',
      license: 'MIT',
      tags: ['workspace', 'test'],
      featured: false,
      verified: false,
      origin: 'authored',
      trust: 'reviewed',
      syncMode: 'snapshot',
      sourceUrl: 'https://github.com/example/workspace-library',
      whyHere: 'A local house copy that proves the workspace catalog is the active source of truth.',
      lastVerified: '',
      vendored: true,
      installSource: '',
      tier: 'house',
      distribution: 'bundled',
      requires: [],
      notes: '',
      labels: [],
      path: `skills/${skillName}`,
    },
  ];
  data.total = data.skills.length;
  fs.writeFileSync(skillsJsonPath, `${JSON.stringify(data, null, 2)}\n`);

  const localSkillDir = path.join(skillsDir, skillName);
  fs.mkdirSync(localSkillDir, { recursive: true });
  fs.writeFileSync(
    path.join(localSkillDir, 'SKILL.md'),
    `---\nname: ${skillName}\ndescription: Use when testing workspace library behavior.\n---\n\n# ${skillName}\n\nThis is a workspace-local house copy.\n`,
  );

  const buildResult = runCommandResult(['build-docs'], { cwd: workspaceDir });
  assert.equal(
    buildResult.status,
    0,
    `build-docs should succeed for seeded workspace: ${buildResult.stdout}${buildResult.stderr}`,
  );
}

export function initGitRepo(repoDir) {
  execSync('git init', { cwd: repoDir, stdio: 'pipe' });
  execSync('git add -A', { cwd: repoDir, stdio: 'pipe' });
  execSync('git -c user.email="test@test.com" -c user.name="Test" commit -m "init"', {
    cwd: repoDir,
    stdio: 'pipe',
  });
}

export function createLocalSkillRepo(skillName, description = 'Fixture skill') {
  const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), `skill-repo-${skillName}-`));
  const skillDir = path.join(repoDir, 'skills', skillName);
  fs.mkdirSync(skillDir, { recursive: true });
  fs.writeFileSync(
    path.join(skillDir, 'SKILL.md'),
    `---\nname: ${skillName}\ndescription: ${description}\n---\n\n# ${skillName}\n\nThis skill comes from ${skillName}.\n`,
  );
  initGitRepo(repoDir);
  return repoDir;
}

export function createFlatSkillLibraryFixture(skillDefs = []) {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flat-skill-library-'));
  for (const definition of skillDefs) {
    const skillDir = path.join(rootDir, definition.dirName || definition.name);
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(
      path.join(skillDir, 'SKILL.md'),
      `---\nname: ${definition.name}\ndescription: ${definition.description}\n${definition.extraFrontmatter || ''}---\n\n# ${definition.name}\n\n${definition.body || definition.description}\n`,
    );
  }
  return {
    rootDir,
    cleanup() {
      fs.rmSync(rootDir, { recursive: true, force: true });
    },
  };
}
