import {
  getInstallCommand,
  getInstallCommandForAgent,
  getSkillsInstallSpec,
} from '../catalog/install-commands.js';
import { getDistributionLabel, getTierLabel } from './items.js';

function agentOptions(skill, agent, installType) {
  const options = [
    {
      id: 'local',
      label: `Install to ${agent}`,
      meta: installType,
      description: `Use the curated library installer for the ${agent} agent path.`,
      command: getInstallCommandForAgent(skill, agent),
      action: { type: 'install', skillName: skill.name, agent },
    },
  ];

  const spec = getSkillsInstallSpec(skill, agent);
  if (spec) {
    options.push({
      id: 'skills',
      label: 'Install with skills.sh',
      meta: 'Upstream skills.sh path',
      description: 'Use the official open skills CLI against the upstream repository.',
      command: spec.command,
      action: {
        type: 'skills-install',
        skillName: skill.name,
        command: spec.command,
        binary: spec.binary,
        args: spec.args,
      },
    });
  }

  return options;
}

function scopeOptions(skill, installType) {
  return [
    {
      id: 'global',
      label: 'Global install',
      meta: installType,
      description: 'Install to ~/.claude/skills/ so it is available in every project.',
      command: getInstallCommand(skill, 'global'),
      action: { type: 'install', skillName: skill.name, scope: 'global' },
    },
    {
      id: 'project',
      label: 'Project install',
      meta: installType,
      description: 'Install to .agents/skills/ so the team can share the same shelf through git.',
      command: getInstallCommand(skill, 'project'),
      action: { type: 'install', skillName: skill.name, scope: 'project' },
    },
  ];
}

/** The install choices for a skill. An option with an `action` closes the app and hands that action to the CLI. */
export function getInstallOptions(skill, agent) {
  const installType = `${getTierLabel(skill)} / ${getDistributionLabel(skill)}`;
  const options = agent ? agentOptions(skill, agent, installType) : scopeOptions(skill, installType);

  if (skill.sourceUrl) {
    options.push({
      id: 'open',
      label: 'Open upstream',
      meta: 'Browser action',
      description: 'Open the upstream source in the browser.',
      command: skill.sourceUrl,
    });
  }

  options.push({
    id: 'cancel',
    label: 'Cancel',
    meta: 'Stay here',
    description: 'Close the chooser and stay on this skill.',
    command: '',
  });

  return options;
}
