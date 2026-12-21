import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { loadCatalogData } from '../src/catalog/data.js';
import { generatedDocsAreInSync } from '../src/catalog/docs.js';
import { getGitHubInstallSpec, getSkillsInstallSpec } from '../src/catalog/install-commands.js';
import { buildCatalog } from '../src/tui/catalog.js';
import { ROOT, assertContains } from './helpers.js';

test('skills.json exists and is valid JSON', () => {
  const content = fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8');
  const data = JSON.parse(content);
  assert(Array.isArray(data.skills), 'skills should be an array');
});

test('skills.json has skills with required fields', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  const required = [
    'name',
    'description',
    'category',
    'workArea',
    'branch',
    'author',
    'license',
    'source',
    'origin',
    'trust',
    'syncMode',
  ];
  const vendoredRequired = [...required, 'whyHere'];

  data.skills.forEach((skill) => {
    const fields = skill.vendored === false ? required : vendoredRequired;
    fields.forEach((field) => {
      assert(skill[field], `Skill ${skill.name} missing ${field}`);
    });
  });
});

test('skills.json provenance metadata is valid', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  const validOrigins = ['authored', 'curated', 'adapted'];
  const validSyncModes = ['authored', 'mirror', 'snapshot', 'adapted', 'live'];

  data.skills.forEach((skill) => {
    assert(validOrigins.includes(skill.origin), `Invalid origin "${skill.origin}" for ${skill.name}`);
    assert(validSyncModes.includes(skill.syncMode), `Invalid syncMode "${skill.syncMode}" for ${skill.name}`);
    if (skill.sourceUrl) {
      assert(
        typeof skill.sourceUrl === 'string' && skill.sourceUrl.startsWith('https://github.com/'),
        `Invalid sourceUrl for ${skill.name}`,
      );
    }

    // whyHere is required for vendored skills, optional for cataloged upstream
    if (skill.vendored !== false) {
      assert(
        typeof skill.whyHere === 'string' && skill.whyHere.trim().length >= 20,
        `whyHere is too thin for ${skill.name}`,
      );
    }

    if (skill.verified) {
      assert(skill.lastVerified, `Verified skill ${skill.name} missing lastVerified`);
    }
  });
});

test('frontend implementation shelf groups the overlapping frontend picks together', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  const anthropicFrontend = data.skills.find((skill) => skill.name === 'frontend-design');
  const openaiFrontend = data.skills.find((skill) => skill.name === 'figma-implement-design');

  assert(anthropicFrontend, 'Expected frontend-design to exist');
  assert(openaiFrontend, 'Expected figma-implement-design to exist');
  assert.equal(anthropicFrontend.branch, 'Implementation');
  assert.equal(openaiFrontend.branch, 'Implementation');
});

test('skills.json does not carry stale popularity metrics', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));

  data.skills.forEach((skill) => {
    assert(!('stars' in skill), `Skill ${skill.name} should not include stars`);
    assert(!('downloads' in skill), `Skill ${skill.name} should not include downloads`);
  });
});

test('vendored skill names match folder names', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  const skillsDir = path.join(ROOT, 'skills');

  data.skills
    .filter((s) => s.vendored !== false)
    .forEach((skill) => {
      const skillPath = path.join(skillsDir, skill.name);
      assert(fs.existsSync(skillPath), `Folder missing for vendored skill: ${skill.name}`);
      assert(fs.existsSync(path.join(skillPath, 'SKILL.md')), `SKILL.md missing for: ${skill.name}`);
    });
});

test('no duplicate skill names', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  const names = data.skills.map((s) => s.name);
  const unique = [...new Set(names)];
  assert.equal(names.length, unique.length, 'Duplicate skill names found');
});

test('all categories are valid', () => {
  const validCategories = ['development', 'document', 'creative', 'business', 'productivity'];
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));

  data.skills.forEach((skill) => {
    assert(
      validCategories.includes(skill.category),
      `Invalid category "${skill.category}" for skill ${skill.name}`,
    );
  });
});

test('collections metadata is valid', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  const names = new Set(data.skills.map((s) => s.name));

  assert(Array.isArray(data.collections), 'collections should be an array');

  data.collections.forEach((collection) => {
    assert(collection.id, 'collection missing id');
    assert(collection.title, `collection ${collection.id} missing title`);
    assert(Array.isArray(collection.skills), `collection ${collection.id} missing skills array`);

    collection.skills.forEach((skillName) => {
      assert(names.has(skillName), `collection ${collection.id} references unknown skill ${skillName}`);
    });
  });
});

test('catalog exposes curated collections with resolved skills', () => {
  const catalog = buildCatalog();
  const myPicks = catalog.collections.find((collection) => collection.id === 'my-picks');
  const mktg = catalog.collections.find((collection) => collection.id === 'mktg');

  assert(
    Array.isArray(catalog.collections) && catalog.collections.length > 0,
    'catalog should expose collections',
  );
  assert(myPicks, 'expected my-picks collection to exist');
  assert(myPicks.skills.length > 0, 'collection should resolve skill objects');
  assertContains(myPicks.skills.map((skill) => skill.name).join(' '), 'frontend-design');
  assert(mktg, 'expected mktg collection to exist');
  assert(mktg.skills.length > 0, 'expected the marketing collection to have skills');
});

test('catalog collections expose install commands for curated packs', () => {
  const catalog = buildCatalog();
  const swiftPack = catalog.collections.find((collection) => collection.id === 'swift-agent-skills');
  const mktgPack = catalog.collections.find((collection) => collection.id === 'mktg');

  assert(swiftPack, 'expected swift-agent-skills collection to exist');
  assert.equal(swiftPack.installCommand, 'npx ai-agent-skills install --collection swift-agent-skills -p');
  assert(mktgPack, 'expected mktg collection to exist');
  assert.equal(mktgPack.installCommand, 'npx ai-agent-skills install --collection mktg -p');
});

test('mktg manifest-backed skills are cataloged on the marketing shelf', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  const mktgSkills = data.skills.filter((skill) => skill.source === 'MoizIbnYousaf/marketing-cli');

  assert.deepEqual(
    mktgSkills.map((skill) => skill.name).sort(),
    [...data.collections.find((collection) => collection.id === 'mktg').skills].sort(),
  );
  ['cmo', 'brand-voice', 'creative', 'seo-audit', 'page-cro', 'typefully'].forEach((name) => {
    assert(
      mktgSkills.some((skill) => skill.name === name),
      `expected ${name} in mktg catalog entries`,
    );
  });
  ['autoresearch', 'mktg-coding-bar', 'mktg-compound'].forEach((name) => {
    assert(!mktgSkills.some((skill) => skill.name === name), `did not expect manifest-missing skill ${name}`);
  });
  mktgSkills.forEach((skill) => {
    assert.equal(skill.workArea, 'marketing');
    assert.equal(skill.source, 'MoizIbnYousaf/marketing-cli');
    assertContains(skill.installSource, `MoizIbnYousaf/marketing-cli/skills/${skill.name}`);
    assertContains(
      skill.sourceUrl,
      `https://github.com/MoizIbnYousaf/marketing-cli/tree/main/skills/${skill.name}`,
    );
  });
});

test('work area metadata is valid', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  const workAreas = data.workAreas || [];
  const ids = new Set(workAreas.map((area) => area.id));

  assert(Array.isArray(workAreas), 'workAreas should be an array');
  assert(workAreas.length > 0, 'workAreas should not be empty');

  workAreas.forEach((area) => {
    assert(area.id, 'work area missing id');
    assert(area.title, `work area ${area.id} missing title`);
    assert(area.description, `work area ${area.id} missing description`);
  });

  data.skills.forEach((skill) => {
    assert(ids.has(skill.workArea), `Skill ${skill.name} has invalid workArea ${skill.workArea}`);
    assert(typeof skill.branch === 'string' && skill.branch.trim(), `Skill ${skill.name} missing branch`);
  });
});

test('skills.sh install spec is created for upstream GitHub skills', () => {
  const catalog = buildCatalog();
  const mirrorSkill = catalog.skills.find((skill) => skill.name === 'figma');
  const snapshotSkill = catalog.skills.find((skill) => skill.name === 'frontend-design');
  const authoredSkill = catalog.skills.find((skill) => skill.name === 'best-practices');

  const mirrorSpec = getSkillsInstallSpec(mirrorSkill, 'codex');
  assert(mirrorSpec, 'Expected mirror skill to expose a skills.sh install spec');
  assertContains(mirrorSpec.command, 'skills@1.4.5');
  assertContains(mirrorSpec.command, 'figma');
  assertContains(mirrorSpec.command, 'codex');
  assertContains(mirrorSpec.command, '--skill');

  const snapshotSpec = getSkillsInstallSpec(snapshotSkill, 'codex');
  assert(snapshotSpec, 'Expected snapshot skill to expose a skills.sh install spec');
  assertContains(snapshotSpec.command, 'https://github.com/anthropics/skills');
  assertContains(snapshotSpec.command, '--skill frontend-design');
  assertContains(snapshotSpec.command, '--agent codex');

  const authoredSpec = getSkillsInstallSpec(authoredSkill, 'codex');
  assert(authoredSpec, 'Expected GitHub-backed authored skill to expose a skills.sh install spec');
  assertContains(authoredSpec.command, 'https://github.com/MoizIbnYousaf/Ai-Agent-Skills');
  assertContains(authoredSpec.command, '--skill best-practices');
});

test('skills.sh install spec respects supported agent mappings', () => {
  const catalog = buildCatalog();
  const mirrorSkill = catalog.skills.find((skill) => skill.name === 'figma');

  assert.equal(
    getSkillsInstallSpec(mirrorSkill, 'project'),
    null,
    'Project agent should not expose skills.sh install',
  );
  assert.equal(
    getSkillsInstallSpec(mirrorSkill, 'letta'),
    null,
    'Unsupported mapped agent should not expose skills.sh install',
  );
});

test('github install spec resolves upstream path for curated external skills', () => {
  const catalog = buildCatalog();
  const snapshotSkill = catalog.skills.find((skill) => skill.name === 'frontend-design');
  const openaiSkill = catalog.skills.find((skill) => skill.name === 'openai-docs');
  const authoredSkill = catalog.skills.find((skill) => skill.name === 'best-practices');

  const snapshotSpec = getGitHubInstallSpec(snapshotSkill, 'codex');
  assert(snapshotSpec, 'Expected curated external skill to expose a GitHub install spec');
  assertContains(snapshotSpec.command, 'anthropics/skills/skills/frontend-design');

  const openaiSpec = getGitHubInstallSpec(openaiSkill, 'codex');
  assert(openaiSpec, 'Expected OpenAI system skill to expose a GitHub install spec');
  assertContains(openaiSpec.command, 'openai/skills/skills/.system/openai-docs');

  assert.equal(
    getGitHubInstallSpec(authoredSkill, 'codex'),
    null,
    'Authored skills should not expose an upstream GitHub install spec',
  );
});

test('skills.json keeps explicit tier, vendored, and distribution fields', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  data.skills.forEach((skill) => {
    assert(skill.tier === 'house' || skill.tier === 'upstream', `Skill ${skill.name} missing explicit tier`);
    assert(typeof skill.vendored === 'boolean', `Skill ${skill.name} missing explicit vendored boolean`);
    assert(
      skill.distribution === 'bundled' || skill.distribution === 'live',
      `Skill ${skill.name} missing explicit distribution`,
    );
  });
});

test('skills.json version matches package.json version', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(
    data.version,
    pkg.version,
    `skills.json version "${data.version}" != package.json "${pkg.version}"`,
  );
});

test('skills.json total matches actual skill count', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  assert.equal(
    data.total,
    data.skills.length,
    `total field is ${data.total} but found ${data.skills.length} skills`,
  );
});

test('skills.json updated field is valid ISO date', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  assert(data.updated, 'updated field is missing');
  assert(!isNaN(Date.parse(data.updated)), `updated field "${data.updated}" is not a valid date`);
});

test('vendored skills have folders, non-vendored do not', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  const vendored = data.skills.filter((s) => s.vendored !== false);
  const cataloged = data.skills.filter((s) => s.vendored === false);
  const folders = fs
    .readdirSync(path.join(ROOT, 'skills'))
    .filter((f) => fs.statSync(path.join(ROOT, 'skills', f)).isDirectory());
  const vendoredNames = new Set(vendored.map((s) => s.name));
  folders.forEach((folder) => {
    assert(vendoredNames.has(folder), `Folder "skills/${folder}" exists but not in skills.json as vendored`);
  });
  vendoredNames.forEach((name) => {
    assert(folders.includes(name), `Vendored skill "${name}" has no folder`);
  });
  cataloged.forEach((skill) => {
    assert(!folders.includes(skill.name), `Non-vendored skill "${skill.name}" should not have a folder`);
    assert(
      skill.installSource || skill.source,
      `Non-vendored skill "${skill.name}" needs installSource or source`,
    );
  });
});

test('batch-fill template whyHere entries are gone', () => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));
  const templatePattern = /without diluting the library's focus/;
  const templateSkills = data.skills.filter((s) => templatePattern.test(s.whyHere));
  assert.equal(
    templateSkills.length,
    0,
    `Expected no batch-fill whyHere entries, found ${templateSkills.length}`,
  );
});

test('generated docs are in sync with skills.json', () => {
  const status = generatedDocsAreInSync(loadCatalogData());
  assert(status.readmeMatches, 'README generated sections drifted from skills.json');
  assert(status.workAreasMatches, 'WORK_AREAS.md drifted from skills.json');
});
