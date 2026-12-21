import path from 'node:path';

import { loadCatalogData } from '../catalog/data.js';
import { generatedDocsAreInSync, writeGeneratedDocs } from '../catalog/docs.js';
import { requireWorkspaceContext } from '../library/active.js';
import { emitDryRunResult, error, info, isJsonOutput, setJsonResultData, success } from '../ui/output.js';

export function buildDocs(options = {}) {
  const context = requireWorkspaceContext('build-docs');
  if (!context) return false;

  try {
    const data = loadCatalogData(context);

    if (options.dryRun) {
      const inSync = generatedDocsAreInSync(data, { context });
      emitDryRunResult(
        'build-docs',
        [
          {
            type: 'write-readme',
            target: `Write ${path.basename(context.readmePath)}`,
            detail: context.readmePath,
          },
          {
            type: 'write-work-areas',
            target: `Write ${path.basename(context.workAreasPath)}`,
            detail: context.workAreasPath,
          },
        ],
        {
          command: 'build-docs',
          readmePath: context.readmePath,
          workAreasPath: context.workAreasPath,
          currentlyInSync: inSync,
        },
      );
      return true;
    }

    writeGeneratedDocs(data, context);
    if (isJsonOutput()) {
      setJsonResultData({
        readmePath: context.readmePath,
        workAreasPath: context.workAreasPath,
      });
    }
    success('Regenerated workspace docs');
    info(`README: ${context.readmePath}`);
    info(`Work areas: ${context.workAreasPath}`);
    return true;
  } catch (e) {
    error(`Failed to build docs: ${e.message}`);
    process.exitCode = 1;
    return false;
  }
}
