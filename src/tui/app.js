import { Box, Text, useApp, useInput, useStdout } from 'ink';
import { useEffect, useMemo, useState } from 'react';

import { loadCatalogData } from '../catalog/data.js';
import { buildReviewQueue } from '../catalog/mutations.js';
import { openInBrowser, runCliMutation } from './actions.js';
import { buildCatalog } from './catalog.js';
import { BrowseScreen } from './components/browse-screen.js';
import { FooterBar, Header } from './components/chrome.js';
import { Dialog } from './components/dialog.js';
import { HelpOverlay, PaletteOverlay, SearchOverlay } from './components/overlays.js';
import { SkillPage } from './components/skill-page.js';
import { TooSmall } from './components/too-small.js';
import { describeDialog } from './dialogs.js';
import { html } from './html.js';
import { clamp, getColumnsPerRow, getViewportProfile, moveGrid } from './layout.js';
import { buildPaletteItems, filterPaletteItems } from './palette.js';
import { buildBreadcrumbs, describeScreen, getLibraryMeta, locate } from './screens.js';
import { searchSkills } from './search.js';
import { resolveTerminalSize, waitForStableTerminalSize } from './terminal.js';
import { COLORS, THEMES, applyTheme } from './theme.js';

const HOME = { type: 'home' };
const STATUS_DURATION_MS = 2600;
const ROOT_MODE_KEYS = { w: 'areas', r: 'sources', e: 'installed' };

const isArrow = (key) => key.upArrow || key.downArrow || key.leftArrow || key.rightArrow;

/** True once the terminal has stopped reporting new sizes, so the first frame is drawn at the right one. */
function useStableTerminal(stdout) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    waitForStableTerminalSize(stdout).then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [stdout]);
  return ready;
}

/** A message that clears itself after a moment. */
function useStatus() {
  const [status, setStatus] = useState(null);
  useEffect(() => {
    if (!status) return undefined;
    const timer = setTimeout(() => setStatus(null), STATUS_DURATION_MS);
    return () => clearTimeout(timer);
  }, [status]);
  return [status, setStatus];
}

function getFooterHint(skill, viewport) {
  if (viewport.micro) {
    if (!skill) return 'Enter open · b back · : commands · w/r/e views · q quit';
    return ['c curate', 'i install', 'p preview', skill.sourceUrl && 'o upstream', 'b back', 'q quit']
      .filter(Boolean)
      .join(' · ');
  }
  const screenKeys = skill
    ? ['b back', 'c curate', 'i install', 'p preview', skill.sourceUrl && 'o upstream']
    : ['Enter open', 'b back', 'w/r/e switch views'];
  return ['/ search', ': palette', ...screenKeys, 't theme', '? help', 'q quit'].filter(Boolean).join(' · ');
}

export function App({ catalog: initialCatalog, scope, agent, onExit, libraryContext }) {
  const { exit } = useApp();
  const { stdout } = useStdout();
  const { columns, rows } = resolveTerminalSize(stdout);
  const viewport = getViewportProfile({ columns, rows });
  const ready = useStableTerminal(stdout);

  const [catalog, setCatalog] = useState(initialCatalog);
  const [rootMode, setRootMode] = useState('areas');
  const [stack, setStack] = useState([HOME]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [previewMode, setPreviewMode] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [themeIndex, setThemeIndex] = useState(0);
  const [status, setStatus] = useStatus();

  const entry = stack[stack.length - 1];
  const canGoBack = stack.length > 1;
  const { skill } = locate(catalog, entry);
  const screen = describeScreen(catalog, entry, rootMode);
  const breadcrumbs = buildBreadcrumbs(catalog, stack, rootMode);
  const themeLabel = THEMES[themeIndex].label;
  const reviewQueue = useMemo(
    () => buildReviewQueue(loadCatalogData(libraryContext)),
    // The catalog is rebuilt after every change to the file on disk.
    [catalog, libraryContext],
  );

  const quit = (action = null) => {
    onExit(action);
    exit();
  };
  const show = (next) => setDialog({ index: 0, value: '', ...next });
  const close = () => setDialog(null);
  const fail = (text) => setStatus({ tone: 'error', text });

  const goTo = (nextStack) => {
    setStack(nextStack);
    setSelectedIndex(0);
    setPreviewMode(false);
    close();
  };
  const open = (next) => goTo((current) => [...current, next]);
  const back = () => goTo((current) => current.slice(0, -1));
  const showRoot = (mode) => {
    setRootMode(mode);
    goTo([HOME]);
  };

  const togglePreview = () => setPreviewMode((value) => !value);
  const cycleTheme = () => {
    const next = (themeIndex + 1) % THEMES.length;
    applyTheme(next);
    setThemeIndex(next);
  };

  /** Change the library through the CLI, so the app and the commands share one set of rules. */
  const mutate = (args, successText) => {
    const result = runCliMutation(args);
    if (result.status !== 0) {
      fail((result.stderr || result.stdout || 'Mutation failed.').trim());
      return false;
    }
    setCatalog(buildCatalog(libraryContext));
    close();
    setStatus({ tone: 'success', text: successText });
    return true;
  };

  const context = {
    catalog,
    skill,
    agent,
    reviewQueue,
    previewMode,
    canGoBack,
    themeLabel,
    show,
    close,
    open,
    back,
    showRoot,
    quit,
    fail,
    mutate,
    togglePreview,
    cycleTheme,
  };

  const describeOpenDialog = () => {
    if (!dialog) return null;
    if (dialog.type === 'help') return { type: 'help' };
    if (dialog.type === 'search') {
      return {
        type: 'search',
        items: searchSkills(catalog.skills, dialog.value),
        choose: (match) => open({ type: 'skill', skillName: match.name }),
      };
    }
    if (dialog.type === 'palette') {
      return {
        type: 'palette',
        items: filterPaletteItems(buildPaletteItems(context), dialog.value),
        choose(command) {
          close();
          command.run();
        },
      };
    }
    return describeDialog(dialog, context);
  };
  const activeDialog = describeOpenDialog();

  const setValue = (value) => setDialog((current) => current && { ...current, value, index: 0 });
  const moveInDialog = (step) =>
    setDialog((current) => ({
      ...current,
      index: clamp(current.index + step, 0, Math.max(0, activeDialog.items.length - 1)),
    }));

  const handleDialogKey = (input, key) => {
    if (key.escape) return close();
    if (activeDialog.type === 'help') {
      if (input === 'q' || input === '?') close();
      return undefined;
    }

    // Letters are shortcuts in a menu. Everywhere else they belong to the text field.
    const letter = activeDialog.isMenu ? input : '';
    if (letter === 'q') return quit();
    if (letter === 'b') return close();
    if (activeDialog.items) {
      if (key.upArrow || letter === 'k') return moveInDialog(-1);
      if (key.downArrow || letter === 'j') return moveInDialog(1);
    }
    if (!key.return) return undefined;
    if (activeDialog.submit && !activeDialog.isMenu) return activeDialog.submit();

    const item = activeDialog.items[dialog.index];
    return item && activeDialog.choose(item);
  };

  const handleSkillKey = (input) => {
    if (input === 'c') show({ type: 'curate' });
    else if (input === 'i') show({ type: 'install' });
    else if (input === 'p') togglePreview();
    else if (input === 'o' && skill.sourceUrl) openInBrowser(skill.sourceUrl);
  };

  const handleGridKey = (input, key) => {
    if (entry === HOME && ROOT_MODE_KEYS[input]) return showRoot(ROOT_MODE_KEYS[input]);
    if (isArrow(key)) {
      const perRow = getColumnsPerRow(columns, screen.grid === 'skill-grid' ? 'skills' : 'default');
      return setSelectedIndex((index) => moveGrid(index, key, screen.items.length, perRow));
    }
    const item = key.return && screen.items[selectedIndex];
    return item && open(screen.open(item.id));
  };

  useInput((input, key) => {
    if (dialog) return handleDialogKey(input, key);
    if (input === 'q') return quit();
    if (input === '/') return show({ type: 'search' });
    if (input === '?') return show({ type: 'help' });
    if (input === ':') return show({ type: 'palette' });
    if (input === 't') return cycleTheme();
    if ((input === 'b' || key.escape) && canGoBack) return back();
    if (skill) return handleSkillKey(input);
    return screen && handleGridKey(input, key);
  });

  const listProps = dialog && {
    query: dialog.value,
    setQuery: setValue,
    selectedIndex: dialog.index,
    viewport,
  };

  const renderOpenDialog = () => {
    if (!activeDialog || activeDialog.type === 'search') return null;
    if (activeDialog.type === 'help') return html`<${HelpOverlay} viewport=${viewport} />`;
    if (activeDialog.type === 'palette') {
      return html`<${PaletteOverlay} ...${listProps} items=${activeDialog.items} />`;
    }
    return html`<${Dialog}
      description=${activeDialog}
      value=${dialog.value}
      setValue=${setValue}
      selectedIndex=${dialog.index}
      skill=${skill}
      agent=${agent}
      viewport=${viewport}
    />`;
  };
  const openDialog = renderOpenDialog();
  const dialogBelowSkill = activeDialog?.type === 'install';

  const renderBody = () => {
    const shared = { breadcrumbs, themeLabel, viewport };
    if (!ready) return null;
    if (viewport.tooSmall) return html`<${TooSmall} ...${shared} />`;
    if (activeDialog?.type === 'search') {
      return html`
        <${Box} flexDirection="column">
          <${Header}
            breadcrumbs=${breadcrumbs}
            title="Search the library"
            subtitle="Find skills by work area, branch, source repo, or title."
            metaItems=${[...getLibraryMeta(catalog), themeLabel]}
            hint="Enter opens a skill · Esc closes search"
            viewport=${viewport}
          />
          <${SearchOverlay} ...${listProps} results=${activeDialog.items} columns=${columns} />
        <//>
      `;
    }
    if (skill) {
      return html`
        <${SkillPage} ...${shared} catalog=${catalog} skill=${skill} previewMode=${previewMode} scope=${scope} agent=${agent}>
          ${dialogBelowSkill ? openDialog : null}
        <//>
      `;
    }
    if (!screen) return null;
    return html`<${BrowseScreen}
      ...${shared}
      screen=${screen}
      selectedIndex=${selectedIndex}
      rootMode=${rootMode}
      isHome=${entry === HOME}
      isEmptyWorkspace=${entry === HOME && catalog.mode === 'workspace' && catalog.total === 0}
    />`;
  };

  return html`
    <${Box} flexDirection="column">
      ${dialogBelowSkill ? null : openDialog}
      ${renderBody()}
      ${
        status
          ? html`
              <${Box} marginTop=${1}>
                <${Text} color=${status.tone === 'error' ? COLORS.warning : COLORS.success}>${status.text}<//>
              <//>
            `
          : null
      }
      <${FooterBar}
        hint=${getFooterHint(skill, viewport)}
        mode=${skill ? 'DETAIL' : (screen?.mode ?? '')}
        detail=${`${breadcrumbs[breadcrumbs.length - 1]} · ${themeLabel}`}
        columns=${columns}
        viewport=${viewport}
      />
    <//>
  `;
}
