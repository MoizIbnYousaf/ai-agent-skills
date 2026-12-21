import { Box, Text } from 'ink';

import { CREATOR_HANDLE, LIBRARY_SIGNATURE } from '../constants.js';
import { html } from '../html.js';
import { compactText } from '../text.js';
import { COLORS } from '../theme.js';

const ROOT_TABS = [
  { id: 'areas', label: 'Shelves (w)' },
  { id: 'sources', label: 'Sources (r)' },
  { id: 'installed', label: 'Installed (e)' },
];

export function Header({ breadcrumbs, title, subtitle, hint, metaItems, viewport }) {
  const { compact, columns } = viewport;
  const signature = columns >= 112 ? LIBRARY_SIGNATURE : 'AI Agent Skills Library';
  const trail = compact ? breadcrumbs[breadcrumbs.length - 1] : breadcrumbs.join(' › ');
  const subtitleText = compactText(subtitle, Math.max(42, columns - 6));
  const metaText = compactText(
    metaItems.slice(0, viewport.maxMetaItems).join(' · '),
    Math.max(36, columns - 4),
  );

  return html`
    <${Box} flexDirection="column" marginBottom=${compact ? 0 : 1}>
      <${Box} marginBottom=${compact ? 0 : 1} flexWrap="wrap">
        <${Text} color=${COLORS.accentSoft}>${signature}<//>
        ${
          viewport.showHeaderBreadcrumbs
            ? html`
                <${Box}>
                  <${Text} color=${COLORS.border}> · <//>
                  <${Text} color=${COLORS.muted}>${trail}<//>
                <//>
              `
            : null
        }
      <//>
      <${Text} bold color=${COLORS.text}>${title}<//>
      ${subtitleText ? html`<${Text} color=${COLORS.muted}>${subtitleText}<//>` : null}
      <${Text} color=${COLORS.muted}>${metaText}<//>
      ${viewport.showHeaderHint ? html`<${Text} color=${COLORS.border}>${hint}<//>` : null}
    <//>
  `;
}

export function ModeTabs({ rootMode, compact }) {
  return html`
    <${Box} marginBottom=${compact ? 0 : 1} flexWrap="wrap">
      ${ROOT_TABS.map(({ id, label }) => {
        const selected = id === rootMode;
        return html`
          <${Box} key=${id} marginRight=${2} marginBottom=${compact ? 0 : 1}>
            <${Text} color=${selected ? COLORS.accent : COLORS.border}>${selected ? '• ' : '· '}<//>
            <${Text} bold=${selected} color=${selected ? COLORS.text : COLORS.muted}>${label}<//>
          <//>
        `;
      })}
    <//>
  `;
}

export function FooterBar({ hint, detail, mode, columns, viewport }) {
  const detailText = compactText(detail, Math.max(28, columns - 18));
  const hintText = compactText(hint, Math.max(34, columns - 4));
  return html`
    <${Box} marginTop=${viewport.compact ? 0 : 1} flexDirection="column">
      <${Box}>
        <${Text} color=${COLORS.accentSoft}>${mode}<//>
        <${Text} color=${COLORS.border}> · <//>
        <${Text} color=${COLORS.muted}>${detailText}<//>
        ${viewport.compact ? null : html`<${Text} color=${COLORS.border}> · ${CREATOR_HANDLE}<//>`}
      <//>
      ${viewport.showFooterHint ? html`<${Text} color=${COLORS.border}>${hintText}<//>` : null}
    <//>
  `;
}

export function ChipRow({ items, selected, compact }) {
  if (items.length === 0) return null;

  return html`
    <${Box} flexWrap="wrap" marginTop=${compact ? 0 : 1}>
      ${items.map(
        (item) => html`
          <${Box}
            key=${item}
            backgroundColor=${selected ? COLORS.chipActiveBg : COLORS.chipBg}
            paddingX=${1}
            marginRight=${1}
            marginBottom=${compact ? 0 : 1}
          >
            <${Text} color=${selected ? COLORS.text : COLORS.muted}>${item}<//>
          <//>
        `,
      )}
    <//>
  `;
}

export function ActionBar({ items }) {
  return html`
    <${Box} marginBottom=${1} flexWrap="wrap">
      ${items.map(
        ({ label, primary }, index) => html`
          <${Box} key=${label} marginRight=${index < items.length - 1 ? 2 : 0} marginBottom=${1}>
            <${Text} color=${primary ? COLORS.accent : COLORS.border}>${primary ? '• ' : '· '}<//>
            <${Text} color=${primary ? COLORS.text : COLORS.muted}>${label}<//>
          <//>
        `,
      )}
    <//>
  `;
}
