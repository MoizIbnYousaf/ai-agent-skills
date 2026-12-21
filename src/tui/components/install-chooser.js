import { Box, Text } from 'ink';

import { html } from '../html.js';
import { getDistributionLabel, getTierLabel } from '../items.js';
import { clamp } from '../layout.js';
import { COLORS } from '../theme.js';
import { ModalOption, ModalShell } from './modal.js';

export function InstallChooser({ skill, agent, options, selectedIndex, columns, viewport }) {
  const chooserWidth = clamp(columns - (viewport.micro ? 4 : 2), 46, viewport.micro ? 72 : 104);
  const installType = `${getTierLabel(skill)} / ${getDistributionLabel(skill)}`;
  const selected = options[selectedIndex] || options[0];

  return html`
    <${ModalShell}
      width=${chooserWidth}
      title=${`Install ${skill.title}`}
      subtitle=${
        agent ? `Choose how to install this ${installType}.` : `Choose where to install this ${installType}.`
      }
      footerLines=${['Enter chooses · Esc closes the chooser']}
    >
      <${Box} marginTop=${1} flexDirection="column">
        ${options.map(
          (option, index) => html`
            <${ModalOption}
              key=${option.id}
              selected=${index === selectedIndex}
              label=${option.label}
              meta=${option.meta}
              description=${option.description}
            />
          `,
        )}
      <//>
      ${
        selected.command
          ? html`
              <${Box} marginTop=${1} flexDirection="column">
                <${Box} backgroundColor=${COLORS.panelRaised} paddingX=${1}>
                  <${Text} color=${COLORS.border}>Command<//>
                <//>
                <${Box} backgroundColor=${COLORS.panelRaised} paddingX=${1}>
                  <${Text} color=${COLORS.text}>${selected.command}<//>
                <//>
              <//>
            `
          : null
      }
    <//>
  `;
}
