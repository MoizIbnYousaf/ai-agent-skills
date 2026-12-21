const SOURCE_NOTES = {
  'ComposioHQ/awesome-claude-skills':
    'Broad practical coverage for workflow, files, research, and adjacent execution tasks.',
  'MoizIbnYousaf/Ai-Agent-Skills':
    'The directly-authored library skills that define the strongest house style here.',
  'anthropics/claude-code':
    'High-signal Claude Code workflows worth keeping when they clearly raise the bar.',
  'anthropics/skills':
    'The strongest general-purpose upstream set in the ecosystem, especially for frontend, workflow, and agent-engineering coverage.',
  'cursor/plugins': 'The pstack skills by Lauren Tan at Cursor. Start with poteto-mode.',
  'emilkowalski/skills': 'Motion, polish and interface craft from Emil Kowalski.',
  'mattpocock/skills': 'Planning, specs and well-designed code from Matt Pocock.',
  'openai/skills':
    'Strong planning, browser, Figma, and implementation-oriented skills that complement the core shelves.',
  'wshobson/agents': 'The systems-heavy source for backend, architecture, and deeper engineering coverage.',
};

export const CREATOR_HANDLE = '@moizibnyousaf';

export const LIBRARY_SIGNATURE = "Moiz's Curated Agent Skills Library";

export const LIBRARY_THESIS = 'Start with a shelf.';

export function sourceNoteFor(sourceSlug, fallback = '') {
  return SOURCE_NOTES[sourceSlug] || fallback || sourceSlug;
}
