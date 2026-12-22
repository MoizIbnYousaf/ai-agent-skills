import fs from 'node:fs';

import { getBundledLibraryContext, readWorkspaceConfig } from '../library/context.js';
import { getCatalogCounts, normalizeCatalogData } from './data.js';

export const README_MARKERS = {
  stats: ['<!-- GENERATED:library-stats:start -->', '<!-- GENERATED:library-stats:end -->'],
  shelves: ['<!-- GENERATED:shelf-table:start -->', '<!-- GENERATED:shelf-table:end -->'],
  collections: ['<!-- GENERATED:collection-table:start -->', '<!-- GENERATED:collection-table:end -->'],
  sources: ['<!-- GENERATED:source-table:start -->', '<!-- GENERATED:source-table:end -->'],
};

const REPO_URL = 'https://github.com/MoizIbnYousaf/Ai-Agent-Skills';
const NPM_URL = 'https://www.npmjs.com/package/ai-agent-skills';

function formatTable(headers, rows) {
  const dividers = headers.map(() => '---');
  return [headers, dividers, ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n');
}

function escapeCell(value) {
  return String(value || '').replace(/\|/g, '\\|');
}

function ensureTrailingNewline(text) {
  return text.endsWith('\n') ? text : `${text}\n`;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderBadge({ href, alt, image, style, logo }) {
  const src = `https://img.shields.io/${image}?style=for-the-badge${style}&logo=${logo}&logoColor=cdd6f4`;
  return `  <a href="${href}"><img alt="${alt}" src="${src}" /></a>`;
}

function renderBadges(data) {
  const size = encodeURIComponent(`${data.skills.length} skills · ${data.workAreas.length} shelves`);
  return [
    '<p align="center">',
    renderBadge({
      href: REPO_URL,
      alt: 'GitHub stars',
      image: 'github/stars/MoizIbnYousaf/Ai-Agent-Skills',
      style: '&label=stars&labelColor=313244&color=89b4fa',
      logo: 'github',
    }),
    renderBadge({
      href: NPM_URL,
      alt: 'npm version',
      image: 'npm/v/ai-agent-skills',
      style: '&label=version&labelColor=313244&color=b4befe',
      logo: 'npm',
    }),
    renderBadge({
      href: NPM_URL,
      alt: 'npm total downloads',
      image: 'npm/dt/ai-agent-skills',
      style: '&label=downloads&labelColor=313244&color=f5e0dc',
      logo: 'npm',
    }),
    renderBadge({
      href: `${REPO_URL}#shelves`,
      alt: 'Library structure',
      image: `badge/library-${size}-cba6f7`,
      style: '&labelColor=313244',
      logo: 'bookstack',
    }),
    '</p>',
  ].join('\n');
}

function renderWorkspaceTotals(data) {
  const shelves = (data.workAreas || []).length;
  const collections = (data.collections || []).length;
  return `<p align="center"><sub>${data.skills.length} skills · ${shelves} shelves · ${collections} collections</sub></p>`;
}

function renderStats(data, context) {
  const { house, upstream } = getCatalogCounts(data);
  const headline = context.mode === 'workspace' ? renderWorkspaceTotals(data) : renderBadges(data);
  return `${headline}\n\n<p align="center"><sub>${house} copies kept here · ${upstream} installed from their authors</sub></p>`;
}

function renderShelfTable(data) {
  const rows = (data.workAreas || []).map((area) => {
    const count = data.skills.filter((skill) => skill.workArea === area.id).length;
    return [escapeCell(area.title), count, escapeCell(area.description)];
  });
  return formatTable(['Shelf', 'Skills', 'What it covers'], rows);
}

function renderCollectionTable(data) {
  const rows = (data.collections || []).map((collection) => {
    const startHere = (collection.skills || []).slice(0, 3).map((name) => `\`${name}\``);
    return [
      `\`${escapeCell(collection.id)}\``,
      escapeCell(collection.description),
      startHere.join(', ') || 'n/a',
    ];
  });
  return formatTable(['Collection', 'Why it exists', 'Start here'], rows);
}

function renderSourceTable(data) {
  const rows = [...Map.groupBy(data.skills, (skill) => skill.source)]
    .map(([source, skills]) => ({ source, count: skills.length }))
    .sort((left, right) => right.count - left.count || left.source.localeCompare(right.source))
    .map(({ source, count }) => [`\`${escapeCell(source)}\``, count]);
  return formatTable(['Source repo', 'Skills'], rows);
}

function replaceSection(content, [start, end], replacement) {
  const pattern = new RegExp(`${escapeRegex(start)}[\\s\\S]*?${escapeRegex(end)}`);
  if (!pattern.test(content)) {
    throw new Error(`Missing generated doc markers: ${start}`);
  }
  return content.replace(pattern, () => `${start}\n${replacement}\n${end}`);
}

function renderReadme(data, source, context) {
  const sections = {
    stats: renderStats(data, context),
    shelves: renderShelfTable(data),
    collections: renderCollectionTable(data),
    sources: renderSourceTable(data),
  };
  const readme = Object.entries(sections).reduce(
    (content, [name, section]) => replaceSection(content, README_MARKERS[name], section),
    source,
  );
  return ensureTrailingNewline(readme);
}

function renderWorkArea(area, areaSkills) {
  const rows = [...Map.groupBy(areaSkills, (skill) => skill.branch)]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([branch, skills]) => [
      escapeCell(branch),
      skills.map((skill) => `\`${skill.name}\``).join(', '),
      escapeCell([...new Set(skills.map((skill) => skill.author || skill.source))].join(', ')),
    ]);

  return [
    `## ${area.title}\n`,
    `${areaSkills.length} skills. ${area.description}\n`,
    formatTable(['Branch', 'Skills', 'Source'], rows),
    '',
  ].join('\n');
}

function renderWorkAreas(data, context) {
  const libraryName = readWorkspaceConfig(context)?.libraryName;
  const sections = (data.workAreas || []).map((area) =>
    renderWorkArea(
      area,
      data.skills.filter((skill) => skill.workArea === area.id),
    ),
  );

  return ensureTrailingNewline(
    [
      `# ${libraryName ? `${libraryName} Work Areas` : 'Work Areas'}`,
      '',
      'Shelf map for the library.',
      '',
      'House copies stay flat under `skills/<name>/`. The catalog holds the real structure.',
      '',
      sections.join('\n'),
    ].join('\n'),
  );
}

export function renderGeneratedDocs(
  rawData,
  { context = getBundledLibraryContext(), readmeSource = fs.readFileSync(context.readmePath, 'utf8') } = {},
) {
  const data = normalizeCatalogData(rawData);
  return {
    readme: renderReadme(data, readmeSource, context),
    workAreas: renderWorkAreas(data, context),
  };
}

export function generatedDocsAreInSync(
  rawData,
  {
    context = getBundledLibraryContext(),
    readmeSource = fs.readFileSync(context.readmePath, 'utf8'),
    workAreasSource = fs.readFileSync(context.workAreasPath, 'utf8'),
  } = {},
) {
  const rendered = renderGeneratedDocs(rawData, { context, readmeSource });
  return {
    readmeMatches: rendered.readme === ensureTrailingNewline(readmeSource),
    workAreasMatches: rendered.workAreas === ensureTrailingNewline(workAreasSource),
    rendered,
  };
}

export function writeGeneratedDocs(rawData, context = getBundledLibraryContext()) {
  const rendered = renderGeneratedDocs(rawData, { context });
  fs.writeFileSync(context.readmePath, rendered.readme);
  fs.writeFileSync(context.workAreasPath, rendered.workAreas);
  return rendered;
}
