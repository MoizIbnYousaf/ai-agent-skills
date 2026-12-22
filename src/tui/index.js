import fs from 'node:fs';
import path from 'node:path';

import { runApp } from '../../vendor/tui/index.js';
import { loadCatalogData } from '../catalog/data.js';
import { buildReviewQueue } from '../catalog/mutations.js';
import { readWorkspaceConfig, resolveLibraryContext } from '../library/context.js';
import { colors } from '../ui/colors.js';
import { listRepoSkills, openInBrowser, runCli } from './actions.js';
import { createBrowser } from './app.js';
import { buildCatalog } from './catalog.js';
import { listSkillFiles, loadSkillFile } from './skill-file.js';

/** The library that ships with the package can only be edited in a checkout of its repository. */
function canEditLibrary(context) {
  return context.mode === 'workspace' || fs.existsSync(path.join(context.rootDir, '.git'));
}

/** Over SSH every frame has to travel, so nothing moves there. */
const isRemote = () => Boolean(process.env.SSH_TTY || process.env.SSH_CONNECTION);

/** Open the browser and wait until it is closed and its last install has finished. */
export async function launchTui({ agent = null, scope = 'global' } = {}) {
  const context = resolveLibraryContext();
  let app = null;
  const browser = createBrowser({
    title:
      context.mode === 'workspace'
        ? readWorkspaceConfig(context)?.libraryName || path.basename(context.rootDir)
        : 'AI Agent Skills',
    agent,
    scope,
    canEdit: canEditLibrary(context),
    motion:
      Boolean(process.stdout.isTTY) &&
      !process.env.NO_COLOR &&
      !process.env.AI_AGENT_SKILLS_NO_MOTION &&
      !isRemote(),
    services: {
      loadCatalog: () => buildCatalog(context),
      loadSkillFile,
      listSkillFiles,
      listRepoSkills,
      runCli,
      openUrl: openInBrowser,
      reviewQueue: () => buildReviewQueue(loadCatalogData(context)),
      close: () => app.stop(),
    },
  });

  // Once the terminal is gone, writing to it fails, and tui would wait for it forever.
  const quit = () => process.exit(129);
  process.stdout.on('error', quit);

  app = runApp({ view: browser.view, keys: browser.keys, mouse: true });
  await app.done();
  process.stdout.off('error', quit);

  if (browser.busy()) console.log(`${browser.busy()}…`);
  await browser.settle();
  for (const line of browser.finished) console.log(`${colors.green}✓${colors.reset} ${line}`);
}
