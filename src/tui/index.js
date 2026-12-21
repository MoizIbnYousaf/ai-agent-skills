import { render } from 'ink';

import { resolveLibraryContext } from '../library/context.js';
import { App } from './app.js';
import { buildCatalog } from './catalog.js';
import { html } from './html.js';
import { enterInteractiveScreen } from './terminal.js';

export async function launchTui({ agent = null, scope = 'global' } = {}) {
  const libraryContext = resolveLibraryContext();
  const catalog = buildCatalog(libraryContext);
  const restoreScreen = enterInteractiveScreen(process.stdout);

  return await new Promise((resolve) => {
    let exitAction = null;
    const instance = render(
      html`<${App}
        catalog=${catalog}
        scope=${scope}
        agent=${agent}
        onExit=${(action) => {
          exitAction = action;
        }}
        libraryContext=${libraryContext}
      />`,
      {
        stdout: process.stdout,
        stdin: process.stdin,
        stderr: process.stderr,
        exitOnCtrlC: true,
        patchConsole: true,
      },
    );

    instance
      .waitUntilExit()
      .then(() => {
        instance.cleanup();
        restoreScreen();
        resolve(exitAction);
      })
      .catch(() => {
        instance.cleanup();
        restoreScreen();
        resolve(exitAction);
      });
  });
}
