import { Box, Text } from 'ink';

import { html } from '../html.js';
import { COLORS } from '../theme.js';

const Lines = ({ lines }) => html`
  <${Box} marginTop=${1} flexDirection="column">
    ${lines.map((line, index) => html`<${Text} key=${index} color=${COLORS.muted}>${line}<//>`)}
  <//>
`;

const Footer = ({ text }) => html`<${Box} marginTop=${1}><${Text} color=${COLORS.muted}>${text}<//><//>`;

function RailInspector({ title, eyebrow, lines, command, footer }) {
  return html`
    <${Box} marginTop=${1} flexDirection="row" alignItems="flex-start">
      <${Text} color=${COLORS.rail}>│<//>
      <${Box} marginLeft=${1} flexDirection="column">
        <${Text} bold color=${COLORS.text}>${title}<//>
        <${Text} color=${COLORS.accentSoft}>${eyebrow}<//>
        <${Lines} lines=${lines} />
        ${
          command
            ? html`
                <${Box} marginTop=${1} backgroundColor=${COLORS.panelRaised} paddingX=${1}>
                  <${Text} color=${COLORS.text}>${command}<//>
                <//>
              `
            : null
        }
        <${Footer} text=${footer} />
      <//>
    <//>
  `;
}

function CardInspector({ title, eyebrow, lines, command, footer }) {
  return html`
    <${Box}
      borderStyle="round"
      borderColor=${COLORS.borderSoft}
      backgroundColor=${COLORS.panelSoft}
      flexDirection="column"
      paddingX=${1}
      paddingY=${0}
      marginTop=${1}
    >
      <${Text} backgroundColor=${COLORS.barContext} color=${COLORS.text}> ${eyebrow} <//>
      <${Text} bold color=${COLORS.text}>${title}<//>
      <${Lines} lines=${lines} />
      ${
        command
          ? html`
              <${Box}
                marginTop=${1}
                borderStyle="round"
                borderColor=${COLORS.border}
                backgroundColor=${COLORS.panel}
                paddingX=${1}
              >
                <${Text} color=${COLORS.text}>${command}<//>
              <//>
            `
          : null
      }
      <${Footer} text=${footer} />
    <//>
  `;
}

/** A titled block of notes: a bordered card, or a lighter rail for narrow columns. */
export function Inspector({ variant = 'card', ...content }) {
  return variant === 'rail'
    ? html`<${RailInspector} ...${content} />`
    : html`<${CardInspector} ...${content} />`;
}
