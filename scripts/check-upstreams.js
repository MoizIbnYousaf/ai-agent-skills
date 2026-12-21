#!/usr/bin/env node

// Confirms that every cataloged upstream skill still exists where skills.json says it does.
// Set GITHUB_TOKEN to avoid GitHub's low anonymous rate limit.

import { loadCatalogData } from '../src/catalog/data.js';
import { parseSource } from '../src/sources/parse.js';

const headers = {
  accept: 'application/vnd.github+json',
  ...(process.env.GITHUB_TOKEN && { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }),
};

async function listFiles({ owner, repo, ref }) {
  const url = `https://api.github.com/repos/${owner}/${repo}/git/trees/${ref || 'HEAD'}?recursive=1`;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);

  const { tree, truncated } = await response.json();
  if (truncated) throw new Error('the repository is too large to list');
  return new Set(tree.map((entry) => entry.path));
}

const upstream = loadCatalogData()
  .skills.filter((skill) => skill.tier === 'upstream')
  .map((skill) => ({ name: skill.name, source: parseSource(skill.installSource || skill.source) }));

const groups = Map.groupBy(
  upstream,
  ({ source }) => `${source.owner}/${source.repo}@${source.ref || 'HEAD'}`,
);

const problems = await Promise.all(
  [...groups].map(async ([label, skills]) => {
    try {
      const files = await listFiles(skills[0].source);
      return skills
        .map(({ name, source }) => ({ name, file: [source.subpath, 'SKILL.md'].filter(Boolean).join('/') }))
        .filter(({ file }) => !files.has(file))
        .map(({ name, file }) => `${name}: ${label} has no ${file}`);
    } catch (cause) {
      return [`${label}: ${cause.message}`];
    }
  }),
);

const broken = problems.flat();
for (const problem of broken) console.error(problem);
console.log(`Checked ${upstream.length} skills in ${groups.size} repositories. ${broken.length} problems.`);
process.exitCode = broken.length > 0 ? 1 : 0;
