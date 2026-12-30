#!/usr/bin/env bash
# Installs this commit as a plugin in Claude Code and Codex, each with an empty home folder, and asks both whether it is there.
# It needs both programs and jq, and no account. CODEX=path names another codex than the one in PATH.
set -euo pipefail
cd "$(dirname "$0")/.."

name=ai-agent-skills
codex=${CODEX:-codex}
version=$(jq -r .version skills.json)
skills=$(find skills -mindepth 2 -maxdepth 2 -name SKILL.md | wc -l | tr -d ' ')
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Only what is committed, as people get it.
git clone --quiet --depth 1 "file://$PWD" "$work/plugin"
export HOME=$work/home CODEX_HOME=$work/home/.codex
unset CLAUDE_CONFIG_DIR
mkdir -p "$CODEX_HOME"

check() { # check AGENT STATE FOLDER: STATE is "<version> <enabled>"
  [ "$2" = "$version true" ] || { echo "$1 says '$2' and not '$version true'" >&2; exit 1; }
  local found
  found=$(find "$3" -path "*/$version/skills/*/SKILL.md" | wc -l | tr -d ' ')
  [ "$found" = "$skills" ] || { echo "$1 has $found skills and not $skills" >&2; exit 1; }
  echo "$1: $name $version is on, with $found skills"
}

claude plugin validate --strict "$work/plugin/.claude-plugin/marketplace.json"
claude plugin marketplace add "$work/plugin"
claude plugin install "$name@$name"
check 'Claude Code' "$(claude plugin list --json | jq -r --arg id "$name@$name" '.[] | select(.id == $id) | "\(.version) \(.enabled)"')" "$HOME/.claude/plugins/cache"

"$codex" plugin marketplace add "$work/plugin"
"$codex" plugin add "$name@$name"
check Codex "$("$codex" plugin list --marketplace "$name" --json | jq -r --arg id "$name@$name" '.installed[] | select(.pluginId == $id) | "\(.version) \(.enabled)"')" "$CODEX_HOME/plugins/cache"
