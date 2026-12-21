import fs from 'node:fs';

import { CONFIG_FILE } from './paths.js';
import { error, warn } from './ui/output.js';

const DEFAULTS = { defaultAgent: null, autoUpdate: false };

export function loadConfig() {
  if (!fs.existsSync(CONFIG_FILE)) return DEFAULTS;
  try {
    const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    if (config === null || typeof config !== 'object') throw new Error('it does not hold settings');
    return { ...DEFAULTS, ...config };
  } catch (cause) {
    warn(`Ignoring the settings in ${CONFIG_FILE}: ${cause.message}`);
    return DEFAULTS;
  }
}

export function saveConfig(config) {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
    return true;
  } catch (e) {
    error(`Failed to save config: ${e.message}`);
    return false;
  }
}
