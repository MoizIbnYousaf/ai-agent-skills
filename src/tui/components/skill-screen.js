import { Box } from 'ink';

import { html } from '../html.js';
import { clamp } from '../layout.js';
import { describeSkillPanels, getSkillActions } from '../skill-panels.js';
import { ActionBar } from './chrome.js';
import { Inspector } from './inspector.js';

/** Draw panels from top to bottom, leaving out the ones that do not apply. */
const Panels = ({ panels, variant }) =>
  panels
    .filter(Boolean)
    .map((panel) => html`<${Inspector} key=${panel.title} ...${panel} variant=${variant} />`);

function MicroLayout({ panels, previewMode }) {
  const { editorial, preview, install, provenance } = panels;
  return html`<${Panels} variant="rail" panels=${[editorial, previewMode && preview, install, provenance]} />`;
}

function StackedLayout({ panels, previewMode, columns }) {
  const { editorial, preview, install, skillsSh, provenance, neighbors } = panels;
  return html`
    <${Box} flexDirection="column">
      <${Box} width=${clamp(columns - 2, 46, 96)} flexDirection="column">
        <${Panels} variant="card" panels=${[editorial, previewMode && preview]} />
      <//>
      <${Panels} variant="card" panels=${[install, skillsSh, provenance, neighbors]} />
    <//>
  `;
}

function WideLayout({ panels, previewMode, columns }) {
  const { editorial, preview, install, skillsSh, sourceUrl, provenance, neighbors } = panels;
  const leftWidth = clamp(Math.floor(columns * 0.23), 28, 34);
  const rightWidth = clamp(Math.floor(columns * 0.27), 30, 38);
  const centerWidth = Math.max(48, columns - leftWidth - rightWidth - 6);

  return html`
    <${Box} flexDirection="row" alignItems="flex-start">
      <${Box} width=${leftWidth} marginRight=${1} flexDirection="column">
        <${Panels} variant="rail" panels=${[provenance, neighbors]} />
      <//>
      <${Box} width=${centerWidth} marginRight=${1} flexDirection="column">
        <${Panels} variant="card" panels=${[editorial, previewMode && preview]} />
      <//>
      <${Box} width=${rightWidth} flexDirection="column">
        <${Panels} variant="rail" panels=${[install, skillsSh, sourceUrl]} />
      <//>
    <//>
  `;
}

const LAYOUTS = { micro: MicroLayout, stacked: StackedLayout, wide: WideLayout };

function chooseLayout(viewport) {
  if (viewport.micro) return 'micro';
  return viewport.showWideHero ? 'wide' : 'stacked';
}

export function SkillScreen({ skill, previewMode, scope, agent, columns, viewport, relatedSkills }) {
  const layout = chooseLayout(viewport);
  const panels = describeSkillPanels({ skill, scope, agent, relatedSkills, layout });

  return html`
    <${Box} flexDirection="column">
      <${ActionBar} items=${getSkillActions(skill, { layout, previewMode })} />
      <${LAYOUTS[layout]} panels=${panels} previewMode=${previewMode} columns=${columns} />
    <//>
  `;
}
