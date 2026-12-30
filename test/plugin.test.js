'use strict';

// The rules for the skills and the plugin that no program checks for us. `rules` gives a list of mistakes, so that the second
// half of this file can break each rule once and see that somebody would notice.
const assert = require('node:assert/strict');
const { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { dirname, join, normalize, relative, sep } = require('node:path');
const { test } = require('node:test');

const ROOT = join(__dirname, '..');
const OURS = 'MoizIbnYousaf/Ai-Agent-Skills';

// Every agent reads the descriptions of all skills that load by themselves, in every session.
const MOST_DESCRIPTION = 13_000;
// Antigravity cuts a longer SKILL.md.
const MOST_SKILL_BYTES = 24_000;

const VERSION_FILES = [
  'package.json', 'skills.json', 'plugin.json', '.claude-plugin/plugin.json', '.claude-plugin/marketplace.json', '.codex-plugin/plugin.json',
  '.antigravity-plugin/plugin.json', '.cursor-plugin/plugin.json', '.devin-plugin/plugin.json', '.grok-plugin/plugin.json',
  '.kimi-plugin/plugin.json', '.omp-plugin/marketplace.json',
];

function filesIn(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesIn(join(folder, e.name)) : [join(folder, e.name)]));
}

/** What the top of a SKILL.md says, as far as the rules need it. */
function front(text) {
  const top = text.split(/^---\s*$/m)[1] ?? '';
  const said = top.match(/^description:[ ]*(.*(?:\n[ ]+.*)*)/m)?.[1] ?? '';
  return {
    name: top.match(/^name:\s*["']?([^"'\n]+)/m)?.[1].trim(),
    description: said.replace(/^[>|][-+]?\s*/, '').replace(/\s+/g, ' ').trim().replace(/^(["'])(.*)\1$/, '$2'),
    isManual: /^disable-model-invocation:\s*true/m.test(top),
  };
}

/** The paths that a Markdown file links to, without the ones in code. */
function links(text) {
  const prose = text.replace(/^(\s*)(```|~~~)[\s\S]*?^\s*\2/gm, '').replace(/`[^`\n]*`/g, '');
  return [...prose.matchAll(/\]\(([^)\s#]+)[^)]*\)/g)].map((m) => m[1]).filter((to) => !/^([a-z][a-z0-9+.-]*:|[/<${])/i.test(to));
}

function rules(root) {
  const wrong = [];
  const read = (path) => readFileSync(join(root, path), 'utf8');
  const catalog = JSON.parse(read('skills.json'));
  const kept = readdirSync(join(root, 'skills'));
  const entries = new Map(catalog.skills.map((s) => [s.name, s]));
  const tops = new Map(kept.map((name) => [name, front(read(`skills/${name}/SKILL.md`))]));

  for (const path of VERSION_FILES) {
    for (const [, version] of read(path).matchAll(/^\s*"version": "([^"]+)"/gm)) {
      if (version !== catalog.version) wrong.push(`${path} says ${version} and skills.json ${catalog.version}`);
    }
  }

  const licenses = read('THIRD_PARTY_LICENSES.md');
  let letters = 0;
  for (const name of kept) {
    const [entry, top, folder] = [entries.get(name), tops.get(name), join(root, 'skills', name)];
    if (!entry) { wrong.push(`${name} is not in skills.json`); continue; }
    if (top.name !== name) wrong.push(`${name} calls itself ${top.name}`);
    if (!existsSync(join(folder, 'LICENSE')) && !existsSync(join(folder, 'LICENSE.txt'))) wrong.push(`${name} has no LICENSE`);
    if (entry.source !== OURS) {
      if (!/^[0-9a-f]{40}$/.test(entry.commit ?? '')) wrong.push(`${name} does not say which commit of ${entry.source} it is from`);
      if (!licenses.includes(`\`skills/${name}\``)) wrong.push(`${name} is not in THIRD_PARTY_LICENSES.md`);
    }
    if (Buffer.byteLength(read(`skills/${name}/SKILL.md`)) > MOST_SKILL_BYTES) wrong.push(`${name} is longer than ${MOST_SKILL_BYTES} bytes`);
    if (!top.isManual) letters += top.description.length;
    // Codex starts a skill by itself unless this file says no.
    const codex = join(folder, 'agents', 'openai.yaml');
    const saysNo = existsSync(codex) && /allow_implicit_invocation:\s*false/.test(readFileSync(codex, 'utf8'));
    if (top.isManual !== saysNo) wrong.push(`${name} is ${top.isManual ? 'manual' : 'automatic'} in Claude Code and not in Codex`);

    const linked = new Set();
    for (const file of filesIn(folder).filter((f) => f.endsWith('.md'))) {
      for (const to of links(readFileSync(file, 'utf8'))) {
        const target = normalize(join(dirname(file), decodeURI(to)));
        const [first, skill] = relative(root, target).split(sep);
        if (first !== 'skills' || !existsSync(target)) wrong.push(`${relative(root, file)} links to ${to}, which is not in a skill`);
        else linked.add(skill);
      }
    }
    // Claude may not start a manual skill, but it may read the file.
    for (const other of entry.requires ?? []) {
      if (tops.get(other)?.isManual && !linked.has(other)) wrong.push(`${name} needs ${other}, which is manual, and does not link to it`);
    }
  }
  if (letters > MOST_DESCRIPTION) wrong.push(`the descriptions of automatic skills have ${letters} characters, more than ${MOST_DESCRIPTION}`);
  for (const s of catalog.skills) if (s.path && !kept.includes(s.name)) wrong.push(`${s.name} has no folder`);
  return wrong;
}

test('the skills and the manifests keep every rule', () => assert.deepEqual(rules(ROOT), []));

/** A library with two small skills that keeps every rule. */
function example() {
  const root = mkdtempSync(join(tmpdir(), 'plugin-rules-'));
  const write = (path, text) => { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text); };
  const edit = (path, from, to) => write(path, readFileSync(join(root, path), 'utf8').replace(from, to));
  for (const path of VERSION_FILES) write(path, '{\n  "version": "1.0.0"\n}\n');
  const entry = (name, more) => ({ name, source: 'a/b', commit: 'c'.repeat(40), path: `skills/${name}`, ...more });
  write('skills.json', JSON.stringify({ version: '1.0.0', skills: [entry('one', { requires: ['two'] }), entry('two')] }, null, 2));
  write('THIRD_PARTY_LICENSES.md', '`skills/one`, `skills/two`');
  write('skills/one/SKILL.md', '---\nname: one\ndescription: First.\n---\n\nRead [two](../two/SKILL.md).\n');
  write('skills/two/SKILL.md', '---\nname: two\ndescription: Second.\ndisable-model-invocation: true\n---\n\n# Two\n');
  write('skills/two/agents/openai.yaml', 'policy:\n  allow_implicit_invocation: false\n');
  for (const name of ['one', 'two']) write(`skills/${name}/LICENSE`, 'MIT\n');
  return { root, write, edit, remove: (path) => rmSync(join(root, path)) };
}

const BROKEN = {
  'an old version in a manifest': [(e) => e.edit('.kimi-plugin/plugin.json', '1.0.0', '0.9.0'), /\.kimi-plugin\/plugin\.json says 0\.9\.0/],
  'a skill that the catalog does not have': [(e) => e.edit('skills.json', '"name": "one"', '"name": "uno"'), /^one is not in skills\.json/],
  'another name in the file': [(e) => e.edit('skills/two/SKILL.md', 'name: two', 'name: zwei'), /calls itself zwei/],
  'no license': [(e) => e.remove('skills/one/LICENSE'), /one has no LICENSE/],
  'no commit': [(e) => e.edit('skills.json', 'c'.repeat(40), 'main'), /which commit of a\/b/],
  'no credit': [(e) => e.write('THIRD_PARTY_LICENSES.md', '`skills/one`'), /two is not in THIRD_PARTY/],
  'a file that Antigravity cuts': [(e) => e.edit('skills/one/SKILL.md', 'Read', `${'x'.repeat(MOST_SKILL_BYTES)}\n\nRead`), /one is longer than/],
  'a manual skill that Codex starts': [(e) => e.remove('skills/two/agents/openai.yaml'), /two is manual in Claude Code/],
  'a link to nothing': [(e) => e.edit('skills/two/SKILL.md', '# Two', '[gone](references/gone.md)'), /links to references\/gone\.md/],
  'a link out of the skills': [(e) => e.edit('skills/two/SKILL.md', '# Two', '[rules](../../THIRD_PARTY_LICENSES.md)'), /which is not in a skill/],
  'a chain to a manual skill without its file': [(e) => e.edit('skills/one/SKILL.md', 'Read [two](../two/SKILL.md)', 'Run two'), /one needs two/],
  'descriptions that are too long': [(e) => e.edit('skills/one/SKILL.md', 'First.', 'x'.repeat(MOST_DESCRIPTION + 1)), /descriptions of automatic skills/],
  'an entry without its folder': [(e) => e.edit('skills.json', '"path": "skills/two"\n    }', '"path": "skills/two"\n    },\n    { "name": "three", "path": "skills/three" }'), /three has no folder/],
};

test('an example without mistakes passes', () => {
  const e = example();
  try { assert.deepEqual(rules(e.root), []); } finally { rmSync(e.root, { recursive: true }); }
});

for (const [name, [breakIt, says]] of Object.entries(BROKEN)) {
  test(`notices ${name}`, () => {
    const e = example();
    try {
      breakIt(e);
      const wrong = rules(e.root);
      assert.ok(wrong.some((w) => says.test(w)), `said: ${JSON.stringify(wrong)}`);
    } finally { rmSync(e.root, { recursive: true }); }
  });
}
