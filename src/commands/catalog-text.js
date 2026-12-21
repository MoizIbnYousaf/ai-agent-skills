import {
  getCollectionBadgeText,
  printCollectionSuggestions,
  resolveCollection,
} from '../catalog/collections.js';
import { colorizeInstallStateLabel, getInstallStateText } from '../catalog/skill.js';
import { colors } from '../ui/colors.js';
import { info, warn } from '../ui/output.js';

/** Tell the reader how a collection id was understood. Returns false when it names no collection. */
export function announceCollection(data, collectionId) {
  const { collection, message, unknown } = resolveCollection(data, collectionId);
  if (collectionId && !collection) {
    warn(message);
    if (unknown) printCollectionSuggestions(data);
    process.exitCode = 1;
    return false;
  }
  if (message) info(message);
  return true;
}

/** The install state, tags and collections that follow a skill's name, each with a leading space. */
export function formatSkillBadges({ data, installStateIndex }, skill, tagColor) {
  const installState = getInstallStateText(skill.name, installStateIndex);
  const collections = getCollectionBadgeText(data, skill);
  return [
    installState && ` ${colorizeInstallStateLabel(installState)}`,
    skill.tags?.length > 0 && ` ${tagColor}[${skill.tags.slice(0, 3).join(', ')}]${colors.reset}`,
    collections && ` ${colors.dim}{${collections}}${colors.reset}`,
  ]
    .filter(Boolean)
    .join('');
}

export function truncate(text, maxLength) {
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
}
