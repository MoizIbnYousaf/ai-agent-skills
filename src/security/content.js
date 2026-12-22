const PROMPT_INJECTION_PATTERNS = [/<\/?system>/i, /\bignore\s+(?:all\s+)?previous\b/i, /\byou are now\b/i];

const BASE64ISH_LINE_PATTERN = /^[A-Za-z0-9+/]{80,}={0,2}$/;

export function sanitizeSkillContent(content) {
  const source = String(content == null ? '' : content);
  const lines = source.split(/\r?\n/);
  let sanitized = false;
  const kept = lines.filter((line) => {
    const trimmed = line.trim();
    if (!trimmed) return true;
    if (PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(line))) {
      sanitized = true;
      return false;
    }
    if (BASE64ISH_LINE_PATTERN.test(trimmed)) {
      sanitized = true;
      return false;
    }
    return true;
  });

  let safeContent = kept.join('\n');
  if (sanitized) {
    safeContent = safeContent.replace(/\n{3,}/g, '\n\n').trim();
    if (!safeContent) {
      safeContent = '[sanitized suspicious content removed]';
    }
  }

  return {
    content: sanitized ? safeContent : source,
    sanitized,
  };
}
