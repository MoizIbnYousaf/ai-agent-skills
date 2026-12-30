#!/usr/bin/env bash
# Writes one version into every file that names it: scripts/set-version.sh 7.1.0
set -euo pipefail
cd "$(dirname "$0")/.."

version=${1-}
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.]+)?$ ]] || { echo "usage: scripts/set-version.sh 7.1.0" >&2; exit 2; }

put() { # put FILE PATTERN: the version stands in quotes after the pattern
  grep -qE "$2\"[^\"]*\"" "$1" || { echo "$1 names no version" >&2; exit 1; }
  sed -E "s/($2)\"[^\"]*\"/\1\"$version\"/" "$1" >"$1.new"
  mv -f "$1.new" "$1"
}

for file in package.json skills.json plugin.json .*-plugin/*.json; do put "$file" '^ *"version": '; done
put package.blood '^ *version: '
put src/core/version.blood 'VERSION: str = '
echo "Every file says $version. Add it with its date to CHANGELOG.md."
