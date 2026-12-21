import { Box } from 'ink';

import { getNeighbors } from '../catalog.js';
import { html } from '../html.js';
import { getDistributionLabel, getTierLabel } from '../items.js';
import { Header } from './chrome.js';
import { SkillScreen } from './skill-screen.js';

export function SkillPage({
  catalog,
  skill,
  previewMode,
  scope,
  agent,
  breadcrumbs,
  themeLabel,
  viewport,
  children,
}) {
  return html`
    <${Box} flexDirection="column">
      <${Header}
        breadcrumbs=${breadcrumbs}
        title=${skill.title}
        subtitle=${skill.description}
        metaItems=${[
          `${skill.workAreaTitle} shelf`,
          skill.branchTitle,
          skill.installStateLabel || 'not installed',
          getTierLabel(skill),
          getDistributionLabel(skill),
          ...(skill.collections || []).slice(0, 2),
          skill.trust,
          themeLabel,
        ]}
        hint="c curates · i installs · p toggles preview · o opens upstream"
        viewport=${viewport}
      />
      <${SkillScreen}
        skill=${skill}
        previewMode=${previewMode}
        scope=${scope}
        agent=${agent}
        columns=${viewport.columns}
        viewport=${viewport}
        relatedSkills=${getNeighbors(catalog, skill, 3)}
      />
      ${children}
    <//>
  `;
}
