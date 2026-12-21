import { Box, Text } from 'ink';

import { html } from '../html.js';
import { getViewportState } from '../layout.js';
import { compactText } from '../text.js';
import { COLORS } from '../theme.js';
import { ChipRow } from './chrome.js';

/** Shorten an item to what its tile has room for. The selected tile gets more. */
function fitTile(item, { width, selected, compact }) {
  const sampleWidth = Math.max(24, width - 8);
  const fitSamples = (count) =>
    item.sampleLines.slice(0, count).map((line) => compactText(line, sampleWidth));

  if (compact) {
    return {
      description: compactText(item.description, Math.max(26, width - 10)),
      chips: item.chips.slice(0, selected ? 2 : 1),
      sampleLines: fitSamples(1),
      footerLeft: compactText(item.footerLeft, Math.max(16, width - 20)),
      footerRight: compactText(item.footerRight, Math.max(12, Math.floor(width / 3))),
    };
  }

  return {
    description: compactText(item.description, selected ? Math.max(54, width * 2) : Math.max(26, width - 8)),
    chips: item.chips,
    sampleLines: fitSamples(selected ? 2 : 1),
    footerLeft: item.footerLeft,
    footerRight: item.footerRight,
  };
}

function AtlasTile({ item, width, minHeight, selected, compact }) {
  const { description, chips, sampleLines, footerLeft, footerRight } = fitTile(item, {
    width,
    selected,
    compact,
  });
  const textColor = selected ? COLORS.text : COLORS.muted;

  return html`
    <${Box}
      width=${width}
      minHeight=${minHeight}
      marginRight=${1}
      marginBottom=${1}
      borderStyle="round"
      borderColor=${selected ? COLORS.accent : COLORS.border}
      backgroundColor=${selected ? COLORS.selectedBg : COLORS.panel}
      paddingX=${1}
      paddingY=${0}
      flexDirection="column"
    >
      <${Box} justifyContent="space-between">
        <${Text} bold=${selected} color=${textColor}>${item.title}<//>
        <${Text}
          backgroundColor=${selected ? COLORS.accent : COLORS.chipBg}
          color=${selected ? COLORS.panelSoft : COLORS.muted}
        >
          ${` ${item.count} `}
        <//>
      <//>
      ${description ? html`<${Box} marginTop=${1}><${Text} color=${textColor}>${description}<//><//>` : null}
      <${ChipRow} items=${chips} selected=${selected} compact=${compact} />
      ${
        sampleLines.length > 0
          ? html`
              <${Box} marginTop=${1} flexDirection="column">
                ${sampleLines.map(
                  (line) => html`<${Text} key=${line} color=${textColor}>${selected ? '◆ ' : ''}${line}<//>`,
                )}
              <//>
            `
          : null
      }
      <${Box} marginTop="auto" justifyContent="space-between">
        <${Text} color=${COLORS.muted}>${footerLeft}<//>
        <${Text} color=${selected ? COLORS.accent : COLORS.muted}>${footerRight}<//>
      <//>
    <//>
  `;
}

/** A grid of tiles that scrolls by whole rows to keep the selected one in view. */
export function AtlasGrid({ items, selectedIndex, columns, rows, mode, reservedRows, compact }) {
  const { visibleItems, visibleIndex, tileWidth, tileHeight, hiddenAbove, hiddenBelow } = getViewportState({
    items,
    selectedIndex,
    columns,
    rows,
    mode,
    compact,
    reservedRows,
  });

  return html`
    <${Box} flexDirection="column">
      ${
        hiddenAbove > 0
          ? html`
              <${Box} marginBottom=${1}>
                <${Text} color=${COLORS.muted}>↑ ${hiddenAbove} more above<//>
              <//>
            `
          : null
      }
      <${Box} flexWrap="wrap">
        ${visibleItems.map(
          (item, index) => html`
            <${AtlasTile}
              key=${item.id}
              item=${item}
              width=${tileWidth}
              minHeight=${tileHeight}
              selected=${index === visibleIndex}
              compact=${compact}
            />
          `,
        )}
      <//>
      ${hiddenBelow > 0 ? html`<${Text} color=${COLORS.muted}>↓ ${hiddenBelow} more below<//>` : null}
    <//>
  `;
}
