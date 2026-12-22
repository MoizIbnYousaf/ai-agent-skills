import fs from 'node:fs';
import path from 'node:path';

import { runApp } from '../../vendor/tui/index.js';
import { loadCatalogData } from '../catalog/data.js';
import { buildReviewQueue } from '../catalog/mutations.js';
import { readWorkspaceConfig, resolveLibraryContext } from '../library/context.js';
import { colors } from '../ui/colors.js';
import { copyText, listRepoSkills, openInBrowser, runCli } from './actions.js';
import { createBrowser } from './app.js';
import { buildCatalog } from './catalog.js';
import { findCopies, getInstalledStamp } from './install-targets.js';
import { listSkillFiles, loadSkillFile } from './skill-file.js';

/** The name under which `mcp` finds a browser that was opened with --agent-access. */
export const AGENT_SERVER = 'ai-agent-skills';

/** The library that ships with the package can only be edited in a checkout of its repository. */
function canEditLibrary(context) {
  return context.mode === 'workspace' || fs.existsSync(path.join(context.rootDir, '.git'));
}

/** Over SSH every frame has to travel, so nothing moves there. */
const isRemote = () => Boolean(process.env.SSH_TTY || process.env.SSH_CONNECTION);

/** Changes with the library's file, or when a skill is installed or removed somewhere else. */
function getStamp({ skillsJsonPath }) {
  const { mtimeMs } = fs.statSync(skillsJsonPath, { throwIfNoEntry: false }) || {};
  return `${mtimeMs} ${getInstalledStamp()}`;
}

/** Open the browser and wait until it is closed and its last install has finished. */
export async function launchTui({ agent = null, scope = 'global', agentAccess = false } = {}) {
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
      findCopies,
      copyText,
      installedStamp: () => getStamp(context),
      openUrl: openInBrowser,
      reviewQueue: () => buildReviewQueue(loadCatalogData(context)),
      close: () => app.stop(),
    },
  });

  // Once the terminal is gone, writing to it fails, and tui would wait for it forever.
  const quit = () => process.exit(129);
  process.stdout.on('error', quit);

  const server = agentAccess
    ? (await import('../../vendor/tui/agent.js')).agentServer({ name: AGENT_SERVER, allow: browser.mayAgent })
    : undefined;
  app = runApp({
    view: browser.view,
    keys: browser.keys,
    mouse: true,
    onFocusChange: browser.focusChanged,
    agent: server,
  });
  await app.done();
  process.stdout.off('error', quit);

  if (browser.busy()) console.log(`${browser.busy()}…`);
  await browser.settle();
  for (const line of browser.finished) console.log(`${colors.green}✓${colors.reset} ${line}`);
  // tui keeps its door for agents open until the program ends, so the program has to end itself.
  if (server) process.stdout.write('', () => process.exit());
}
