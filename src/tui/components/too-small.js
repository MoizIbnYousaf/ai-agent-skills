import { Box } from 'ink';

import { html } from '../html.js';
import { Header } from './chrome.js';
import { Inspector } from './inspector.js';

export function TooSmall({ breadcrumbs, themeLabel, viewport }) {
  return html`
    <${Box} flexDirection="column">
      <${Header}
        breadcrumbs=${breadcrumbs}
        title="Terminal too small for the library"
        subtitle="Use a larger terminal for browse, or fall back to the text commands below."
        metaItems=${[`${viewport.columns}x${viewport.rows}`, 'minimum 60x18', themeLabel]}
        hint="Try list, collections, info, or widen the terminal."
        viewport=${viewport}
      />
      <${Inspector}
        title="Text-mode fallback"
        eyebrow="Library commands"
        lines=${[
          'npx ai-agent-skills collections',
          'npx ai-agent-skills list --work-area frontend',
          'npx ai-agent-skills info frontend-design',
        ]}
        footer="Resize the terminal to at least 60x18 to open the library again."
      />
    <//>
  `;
}
