import { createMarkdown, mergeStyles, widthOf, wrap } from '../../../vendor/tui/index.js';

/** Below this many columns a table that does not fit would break its words. */
const STACK_COLUMNS = 70;

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const DIVIDER = /^\s*(?:\|\s*)?:?-+:?(?:\s*\|\s*:?-+:?)*(?:\s*\|\s*|\s*)$/;

const cellsOf = (line) =>
  line
    .trim()
    .replace(/^\||(?<!\\)\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replaceAll('\\|', '|').trim());

/** The columns a table needs to show every cell on one line. */
function widthOfTable(rows) {
  const columns = Math.max(...rows.map((row) => row.length));
  let width = columns * 3 + 1;
  for (let column = 0; column < columns; column++) {
    width += Math.max(...rows.map((row) => widthOf(row[column] || '')));
  }
  return width;
}

/** Each row as a list item, with one line for each cell: `label: value`. */
function stackRows([labels, ...rows]) {
  return rows.flatMap((row) => {
    const cells = row
      .map((cell, column) => ({ label: labels[column], cell }))
      .filter(({ cell }) => cell)
      .map(({ label, cell }) => (label ? `**${label.replaceAll('**', '')}:** ${cell}` : cell));
    // Two spaces at the end break the line there.
    return cells.length === 0 ? [] : [`- ${cells.join('  \n  ')}`, ''];
  });
}

/** Write the tables that are too wide for `width` as lists. Tables in code stay as they are. */
export function stackTables(markdown, width) {
  if (width >= STACK_COLUMNS) return markdown;
  const lines = markdown.split(/\r?\n/);
  const out = [];
  let fence = null;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const marker = line.match(FENCE)?.[1];
    if (fence ? line.trim().startsWith(fence) : marker) fence = fence ? null : marker;
    if (fence || !line.includes('|') || !DIVIDER.test(lines[index + 1] ?? '')) {
      out.push(line);
      continue;
    }
    let end = index + 2;
    while (lines[end]?.includes('|') && lines[end].trim()) end += 1;
    const rows = [line, ...lines.slice(index + 2, end)].map(cellsOf);
    if (widthOfTable(rows) > width) out.push('', ...stackRows(rows));
    else out.push(...lines.slice(index, end));
    index = end - 1;
  }
  return out.join('\n');
}

/** Lines of spans for a file, `width` columns wide. */
export function renderMarkdown(frame, theme, markdown, width) {
  // Its plain text has no background of its own, which would leave holes in the surface.
  const styles = {
    ...frame.styles,
    style: (input) => frame.styles.style(mergeStyles(theme.text, input)),
  };
  return createMarkdown(styles, theme.markdown).lines(stackTables(markdown, width), width);
}

/** Lines of spans for code and plain text. A line that is too long goes on under its own indent. */
export function renderCode(theme, code, width, isProse) {
  const style = isProse ? theme.text : mergeStyles(theme.text, theme.markdown.code);
  return code.split(/\r?\n/).flatMap((line) => {
    const indent = Math.min(line.search(/\S|$/), Math.floor(width / 4));
    const parts = wrap(line.trimStart(), width - indent);
    return parts.length === 0 ? [[]] : parts.map((part) => [{ text: ' '.repeat(indent) + part, style }]);
  });
}
