function fitText(text, maxLength) {
  const value = String(text || '');
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1)}…`;
}

function stripFrontmatter(markdown) {
  if (typeof markdown !== 'string' || markdown.length === 0) return '';
  if (!markdown.startsWith('---\n')) return markdown;
  const secondFence = markdown.indexOf('\n---\n', 4);
  if (secondFence === -1) return markdown;
  return markdown.slice(secondFence + 5).trim();
}

export function compactText(text, maxLength) {
  return fitText(
    String(text || '')
      .replace(/\s+/g, ' ')
      .trim(),
    maxLength,
  );
}

export function formatPreviewLines(markdown, maxLines = 12) {
  const rawLines = stripFrontmatter(markdown).split('\n');
  const lines = [];
  let inCodeBlock = false;

  for (const rawLine of rawLines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
      continue;
    }

    if (trimmed.startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      lines.push(inCodeBlock ? 'Code sample' : '');
      continue;
    }

    if (inCodeBlock) {
      lines.push(`  ${fitText(trimmed, 64)}`);
      continue;
    }

    if (trimmed.startsWith('# ')) {
      lines.push(trimmed.slice(2).toUpperCase());
      continue;
    }

    if (trimmed.startsWith('## ')) {
      lines.push(`Section: ${trimmed.slice(3)}`);
      continue;
    }

    if (trimmed.startsWith('### ')) {
      lines.push(`• ${trimmed.slice(4)}`);
      continue;
    }

    lines.push(compactText(trimmed, 84));
    if (lines.length >= maxLines) break;
  }

  return lines
    .filter((line, index, list) => !(line === '' && (index === 0 || index === list.length - 1)))
    .slice(0, maxLines);
}
