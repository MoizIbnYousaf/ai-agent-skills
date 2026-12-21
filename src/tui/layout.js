export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getTier(columns, rows) {
  if (columns < 60 || rows < 18) return 'too-small';
  if (columns < 90 || rows <= 26) return 'micro';
  if (columns < 120 || rows <= 34) return 'compact';
  return 'comfortable';
}

const MAX_META_ITEMS = { 'too-small': 3, micro: 3, compact: 4, comfortable: 6 };

/** What fits in a terminal of this size. `compact` is true for the micro tier too. */
export function getViewportProfile({ columns, rows }) {
  const tier = getTier(columns, rows);
  const micro = tier === 'micro';

  return {
    columns,
    rows,
    tier,
    tooSmall: tier === 'too-small',
    micro,
    compact: micro || tier === 'compact',
    showWideHero: tier === 'comfortable' && columns >= 138,
    showHeaderBreadcrumbs: !micro,
    showHeaderHint: tier === 'comfortable',
    showFooterHint: !micro,
    maxMetaItems: MAX_META_ITEMS[tier],
  };
}

/** How many rows the header, footer and preview need around a grid. */
export function getReservedRows(grid, viewport, { showInspector }) {
  if (viewport.micro) return 9;
  if (viewport.compact) return 11;
  return (grid === 'skill-grid' ? 18 : 15) + (showInspector ? 6 : 0);
}

export function getColumnsPerRow(columns, mode) {
  if (mode === 'skills') {
    if (columns >= 150) return 3;
    return columns >= 108 ? 2 : 1;
  }

  if (columns >= 150) return 4;
  if (columns >= 108) return 3;
  return columns >= 72 ? 2 : 1;
}

export function getAtlasTileHeight(mode, compact) {
  if (mode === 'skills') return compact ? 7 : 11;
  return compact ? 8 : 12;
}

export function moveGrid(index, key, itemCount, columnsPerRow) {
  let next = index;
  if (key.upArrow) next -= columnsPerRow;
  else if (key.downArrow) next += columnsPerRow;
  else if (key.leftArrow) next -= 1;
  else if (key.rightArrow) next += 1;
  return clamp(next, 0, Math.max(0, itemCount - 1));
}

/** The first of `visibleCount` positions, chosen to keep the selected one near the middle. */
export function getWindowStart(selectedIndex, visibleCount, totalCount) {
  return clamp(selectedIndex - Math.floor(visibleCount / 2), 0, Math.max(0, totalCount - visibleCount));
}

/** The part of a grid that fits on screen, in whole rows of tiles. */
export function getViewportState({ items, selectedIndex, columns, rows, mode, compact, reservedRows }) {
  const columnsPerRow = getColumnsPerRow(columns, mode);
  const gutters = (columnsPerRow - 1) * 2;
  const minTileWidth = mode === 'skills' ? 32 : 28;
  const tileHeight = getAtlasTileHeight(mode, compact);

  const visibleRows = Math.max(1, Math.floor((rows - reservedRows) / tileHeight));
  const totalRows = Math.ceil(items.length / columnsPerRow);
  const startRow = getWindowStart(Math.floor(selectedIndex / columnsPerRow), visibleRows, totalRows);
  const startIndex = startRow * columnsPerRow;
  const visibleItems = items.slice(startIndex, startIndex + visibleRows * columnsPerRow);

  return {
    tileWidth: Math.max(minTileWidth, Math.floor((columns - gutters) / columnsPerRow)),
    tileHeight,
    visibleRows,
    visibleItems,
    visibleIndex: clamp(selectedIndex - startIndex, 0, Math.max(0, visibleItems.length - 1)),
    hiddenAbove: startIndex,
    hiddenBelow: items.length - startIndex - visibleItems.length,
  };
}
