import fs from 'node:fs';
import path from 'node:path';

import { sandboxOutputPath } from '../security/files.js';
import { colors } from '../ui/colors.js';
import { emitDryRunResult, error, isJsonOutput, log, setJsonResultData, success } from '../ui/output.js';

export function initSkill(name, options = {}) {
  const skillName = name || path.basename(process.cwd());
  const targetDir = name ? path.join(process.cwd(), name) : process.cwd();
  sandboxOutputPath(targetDir, process.cwd());
  const skillMdPath = path.join(targetDir, 'SKILL.md');

  if (fs.existsSync(skillMdPath)) {
    error(`SKILL.md already exists at ${skillMdPath}`);
    process.exitCode = 1;
    return false;
  }

  const safeName = skillName
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (options.dryRun) {
    emitDryRunResult(
      'init',
      [
        {
          type: 'create-skill',
          target: `Create ${safeName}/SKILL.md`,
          detail: skillMdPath,
        },
      ],
      {
        command: 'init',
        name: safeName,
        targetDir,
        skillMdPath,
      },
    );
    return true;
  }

  const template = `---
name: ${safeName}
description: Describe when this skill should trigger, not what it does.
---

# ${safeName}

## When to Use

Describe the conditions that should activate this skill.

## Instructions

What the agent should do when this skill is active.

## Gotchas

Specific failure modes or non-obvious behaviors the agent would hit without this guidance.
`;

  if (name && !fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  fs.writeFileSync(skillMdPath, template);
  if (isJsonOutput()) {
    setJsonResultData({
      name: safeName,
      targetDir,
      skillMdPath,
    });
  }
  success(`Created ${skillMdPath}`);
  log(`\n${colors.dim}Edit the file, then validate:${colors.reset}`);
  log(`  npx ai-agent-skills validate ${name ? name : '.'}`);
  return true;
}
