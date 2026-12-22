import { getLibraryModeHint } from '../library/active.js';
import { AGENT_PATHS } from '../paths.js';
import { colors } from '../ui/colors.js';
import { log } from '../ui/output.js';

export function showHelp() {
  const libraryHint = getLibraryModeHint();
  const activeLibraryLine = libraryHint ? `\n${libraryHint}\n` : '\n';
  log(`
${colors.bold}AI Agent Skills${colors.reset}
The package manager for agent skills${activeLibraryLine}

${colors.bold}Usage:${colors.reset}
  npx ai-agent-skills [command] [options]

${colors.bold}Commands:${colors.reset}
  ${colors.green}browse${colors.reset}                Browse the library in the terminal
  ${colors.green}mcp${colors.reset}                   MCP server for a browser opened with --agent-access, which can only look
  ${colors.green}swift${colors.reset}                 Install the curated Swift hub
  ${colors.green}mktg${colors.reset}                  Install the curated mktg marketing pack
  ${colors.green}install <source>${colors.reset}      Install skills from the library, a collection, GitHub, git URL, or a local path
  ${colors.green}add <source>${colors.reset}          Add a bundled pick, upstream repo skill, or house copy to a workspace
  ${colors.green}list${colors.reset}                  List catalog skills
  ${colors.green}search <query>${colors.reset}        Search the catalog
  ${colors.green}info <name>${colors.reset}           Show skill details and provenance
  ${colors.green}preview <name>${colors.reset}        Preview a skill's content
  ${colors.green}collections${colors.reset}           Browse curated collections
  ${colors.green}curate <name>${colors.reset}         Edit shelf placement and catalog metadata
  ${colors.green}uninstall <name>${colors.reset}      Remove an installed skill
  ${colors.green}sync [name]${colors.reset}           Refresh installed skills
  ${colors.green}update [name]${colors.reset}         Compatibility alias for sync
  ${colors.green}check${colors.reset}                 Compare installed skills with their sources
  ${colors.green}init [name]${colors.reset}           Create a new SKILL.md template
  ${colors.green}init-library <name>${colors.reset}   Create a managed library workspace
  ${colors.green}import [path]${colors.reset}         Import local skills into the active managed workspace
  ${colors.green}build-docs${colors.reset}            Regenerate README.md and WORK_AREAS.md in a workspace
  ${colors.green}config${colors.reset}                Manage CLI settings
  ${colors.green}catalog <repo>${colors.reset}       Add upstream skills to the catalog (no local copy)
  ${colors.green}vendor <source>${colors.reset}       Create a house copy from an explicit source
  ${colors.green}doctor${colors.reset}                Diagnose install issues
  ${colors.green}validate [path]${colors.reset}       Validate a skill directory, or the library you are in
  ${colors.green}describe <command>${colors.reset}     Show machine-readable schema for one command

${colors.bold}Scopes:${colors.reset}
  ${colors.cyan}(default)${colors.reset}             ~/.claude/skills/        Global, available everywhere
  ${colors.cyan}-p, --project${colors.reset}         .agents/skills/          Project, committed with your repo

${colors.bold}Source formats:${colors.reset}
  swift                                          Install the Swift hub (default global targets)
  install pdf                                    From this library
  install --collection swift-agent-skills        Install a curated collection
  install --collection mktg                      Install the curated mktg marketing pack
  anthropics/skills                              Direct repo install (default global targets)
  ./local-path                                   Direct local repo install (default global targets)
  install anthropics/skills                      All skills from a GitHub repo
  install anthropics/skills@frontend-design      One skill from a repo
  install anthropics/skills --skill pdf          Select specific skills
  install anthropics/skills --list               List skills without installing
  install ./local-path                           From a local directory

${colors.bold}Options:${colors.reset}
  ${colors.cyan}-g, --global${colors.reset}          Install to global scope (default)
  ${colors.cyan}-p, --project${colors.reset}         Install to project scope (.agents/skills/)
  ${colors.cyan}--collection <id>${colors.reset}     Install or filter a curated collection
  ${colors.cyan}--skill <name>${colors.reset}        Select specific skills from a source
  ${colors.cyan}--list${colors.reset}                List available skills without installing
  ${colors.cyan}--yes${colors.reset}                 Skip prompts (for CI/CD)
  ${colors.cyan}--all${colors.reset}                 Install to both global and project scopes
  ${colors.cyan}--dry-run${colors.reset}             Show what would be installed
  ${colors.cyan}--force${colors.reset}               Replace a skill folder that this CLI did not install
  ${colors.cyan}--no-deps${colors.reset}             Skip dependency expansion for catalog installs
  ${colors.cyan}--agent <name>${colors.reset}        Install for one agent
  ${colors.cyan}--format <text|json>${colors.reset}  Select output format
  ${colors.cyan}help --json${colors.reset}            Emit machine-readable CLI schema

${colors.bold}Use it from an agent:${colors.reset}
  Any Agent Skills-compatible agent with shell access can run this CLI directly
  Prompts are optional. In non-TTY flows, pass explicit metadata like --area, --branch, and --why

${colors.bold}Categories:${colors.reset}
  development, document, creative, business, productivity

${colors.bold}Examples:${colors.reset}
  npx ai-agent-skills                            Launch the terminal browser
  npx ai-agent-skills swift                      Install the Swift hub to the default global targets
  npx ai-agent-skills mktg                       Install the mktg marketing pack to the default global targets
  npx ai-agent-skills install frontend-design    Install to ~/.claude/skills/
  npx ai-agent-skills install pdf -p             Install to .agents/skills/
  npx ai-agent-skills install --collection swift-agent-skills -p
  npx ai-agent-skills init-library my-library    Create a managed workspace
  npx ai-agent-skills init-library . --areas "mobile,workflow,research" --import
  npx ai-agent-skills add frontend-design --area frontend --branch Implementation --why "I want this in my own library."
  npx ai-agent-skills import --auto-classify     Import skills from the active workspace root
  npx ai-agent-skills install frontend-design -p Install one workspace pick to project scope
  npx ai-agent-skills sync frontend-design -p    Refresh one installed skill in project scope
  npx ai-agent-skills build-docs                 Regenerate workspace docs
  npx ai-agent-skills anthropics/skills          Install repo skills to the default global targets
  npx ai-agent-skills install anthropics/skills  Install all skills from repo
  npx ai-agent-skills search workflow            Search the catalog
  npx ai-agent-skills curate frontend-design --branch Implementation
  npx ai-agent-skills curate review
  npx ai-agent-skills vendor ~/repo --skill my-skill --area frontend --branch React --why "I want the local copy."

${colors.bold}Agents:${colors.reset}
  --agent takes one of: ${Object.keys(AGENT_PATHS).join(', ')}

${colors.bold}More info:${colors.reset}
  Use ${colors.cyan}list${colors.reset} and ${colors.cyan}collections${colors.reset} to inspect the active library
  https://github.com/MoizIbnYousaf/Ai-Agent-Skills
`);
}
