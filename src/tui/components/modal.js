import { Box, Text } from 'ink';

import { html } from '../html.js';
import { COLORS } from '../theme.js';

export function ModalShell({ title, subtitle, width, children, footerLines }) {
  return html`
    <${Box}
      width=${width}
      alignSelf="center"
      borderStyle="round"
      borderColor=${COLORS.accent}
      backgroundColor=${COLORS.panel}
      flexDirection="column"
      paddingX=${1}
      paddingY=${0}
      marginBottom=${1}
    >
      <${Text} backgroundColor=${COLORS.barMode} color=${COLORS.panelSoft}> ${title} <//>
      <${Box} marginTop=${1}><${Text} color=${COLORS.muted}>${subtitle}<//><//>
      ${children}
      <${Box} marginTop=${1} flexDirection="column">
        ${footerLines.map((line) => html`<${Text} key=${line} color=${COLORS.muted}>${line}<//>`)}
      <//>
    <//>
  `;
}

export function ModalOption({ label, meta, description, selected }) {
  return html`
    <${Box}
      backgroundColor=${selected ? COLORS.selectedBg : COLORS.panelSoft}
      paddingX=${1}
      marginBottom=${1}
      flexDirection="column"
    >
      <${Text} color=${selected ? COLORS.text : COLORS.muted}>${selected ? '› ' : '  '}${label}<//>
      ${meta ? html`<${Text} color=${COLORS.border}>${meta}<//>` : null}
      ${description ? html`<${Text} color=${COLORS.muted}>${description}<//>` : null}
    <//>
  `;
}
