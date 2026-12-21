import { Box } from 'ink';

import { html } from '../html.js';
import { getReservedRows } from '../layout.js';
import { AtlasGrid } from './atlas.js';
import { Header, ModeTabs } from './chrome.js';
import { Inspector } from './inspector.js';

const EmptyWorkspace = () => html`
  <${Inspector}
    title="This workspace is empty"
    eyebrow="Start your own library"
    lines=${[
      'Start by adding your first skill from the bundled reference library.',
      'Then use repo adds and house copies when you want more control.',
      'Commands: add, catalog, vendor, build-docs.',
    ]}
    command="npx ai-agent-skills add frontend-design --area frontend --branch Implementation --why 'I want this on my shelf.'"
    footer="Use : for the command palette. Add From Library and Build Docs are available there."
  />
`;

/** A grid of tiles with a header, and a preview of the focused tile when there is room. */
export function BrowseScreen({
  screen,
  selectedIndex,
  rootMode,
  isHome,
  isEmptyWorkspace,
  breadcrumbs,
  themeLabel,
  viewport,
}) {
  const showPreview = !viewport.compact && Boolean(screen.items[selectedIndex]);
  const reservedRows = getReservedRows(screen.grid, viewport, {
    showInspector: isHome ? showPreview : !viewport.compact,
  });

  return html`
    <${Box} flexDirection="column">
      <${Header}
        breadcrumbs=${breadcrumbs}
        title=${screen.title}
        subtitle=${screen.subtitle}
        metaItems=${[...screen.meta, themeLabel]}
        hint=${screen.hint}
        viewport=${viewport}
      />
      ${isHome ? html`<${ModeTabs} rootMode=${rootMode} compact=${viewport.compact} />` : null}
      ${
        isEmptyWorkspace
          ? html`<${EmptyWorkspace} />`
          : html`
              <${Box} marginTop=${1}>
                <${AtlasGrid}
                  items=${screen.items}
                  selectedIndex=${selectedIndex}
                  columns=${viewport.columns}
                  rows=${viewport.rows}
                  mode=${screen.grid === 'skill-grid' ? 'skills' : 'default'}
                  reservedRows=${reservedRows}
                  compact=${viewport.compact}
                />
              <//>
            `
      }
      ${!isEmptyWorkspace && showPreview ? html`<${Inspector} ...${screen.preview(selectedIndex)} />` : null}
    <//>
  `;
}
