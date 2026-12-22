import { split } from '../../../vendor/tui/index.js';
import { getNeighbors } from '../catalog.js';
import { drawPills } from '../views/draw.js';
import { buildCardLines, cardTextWidth, drawSkillCard } from '../views/skill-card.js';
import { drawSkillList } from '../views/skill-list.js';

const TWO_CARDS_COLUMNS = 76;
const LIST_COLUMNS = { min: 34, max: 58 };

/** The list of skills with the open one next to it. */
export function createScreensLibrary(app) {
  const { state } = app;

  function describeEmptyList() {
    if (app.catalog.skills.length === 0) {
      return ['This library is empty.', app.canEdit ? 'Press : to add your first skill.' : ''];
    }
    return ['Nothing matches.', 'Press esc to go back.'];
  }

  function drawMain(frame, rect, theme) {
    const { rows } = app.rowsNow();
    const skill = app.currentSkill();
    const listOnly = rect.columns < TWO_CARDS_COLUMNS;
    const listColumns = Math.max(
      LIST_COLUMNS.min,
      Math.min(LIST_COLUMNS.max, Math.floor(rect.columns * 0.4)),
    );
    const [listRect, cardRect] = listOnly ? [rect, rect] : split(rect, 'columns', [listColumns, -1], 2);
    app.layout = { cardLast: 0, page: Math.max(1, rect.rows - 4), listOnly, card: null, lines: [] };

    if (!listOnly || state.mode !== 'skill') {
      state.listOffset = drawSkillList(frame, listRect, {
        rows,
        selectedSkill: skill,
        offset: state.listOffset,
        query: state.query,
        isFocused: state.mode === 'list',
        theme,
        hueOf: app.hueOf,
        hits: app.hits,
        empty: describeEmptyList(),
        select(clicked) {
          const isOpen = clicked === skill && state.mode === 'list';
          app.select(app.rowsNow().skills.indexOf(clicked));
          state.mode = 'list';
          if (isOpen) app.actions.open();
        },
      });
    }
    if (listOnly && state.mode !== 'skill') return;

    app.hits.push({ ...cardRect, run: app.actions.open });
    const width = cardTextWidth(cardRect);
    const file = skill && app.files.get(skill.name);
    const isSame =
      app.cardCache?.skill === skill &&
      app.cardCache.file === file &&
      app.cardCache.width === width &&
      app.cardCache.theme === theme;
    if (skill && !isSame) {
      const similar = getNeighbors(app.catalog, skill, 3).map((neighbor) => neighbor.name);
      const lines = buildCardLines(
        { skill, file, frame, theme, hueOf: app.hueOf, similar, actions: app.actions },
        width,
      );
      app.cardCache = { skill, file, width, theme, lines };
    }
    app.layout.card = cardRect;
    app.layout.cardLast = drawSkillCard(frame, cardRect, {
      skill,
      lines: app.cardCache?.lines || [],
      offset: state.cardOffset,
      hue: skill ? app.hueOf(skill.workArea) : 0,
      isFocused: state.mode === 'skill',
      theme,
      hits: app.hits,
    });
  }

  function drawLibrary(frame, rect, theme) {
    const isRoomy = rect.rows >= 24;
    const gap = isRoomy ? 1 : 0;
    const [, header, , search, , shelfRow, , main, , footer] = split(rect, 'rows', [
      rect.rows >= 30 ? 1 : 0,
      1,
      gap,
      1,
      gap,
      1,
      rect.rows >= 16 ? 1 : 0,
      -1,
      rect.rows >= 28 ? 1 : 0,
      1,
    ]);
    const { shelves } = app.rowsNow();

    app.drawHeader(frame, header, theme);
    app.drawSearch(frame, search, theme);
    drawPills(frame, shelfRow, shelves, {
      active: shelves.findIndex(({ id }) => id === state.shelf),
      choose: (index) => app.filter({ shelf: shelves[index].id }),
      theme,
      hits: app.hits,
    });
    drawMain(frame, main, theme);
    app.drawFooter(frame, footer, theme);
  }

  return { drawLibrary };
}
