#!/bin/sh
# Prints the name and description of each skill in the folder that is given. [manual] marks the ones that only a person starts.
[ -d "$1" ] || { echo "usage: list.sh FOLDER-WITH-SKILLS" >&2; exit 2; }
awk '
FNR == 1 { show(); part = 0; reading = 0; text = ""; manual = ""; name = FILENAME; sub(/\/SKILL\.md$/, "", name); sub(/.*\//, "", name) }
{ sub(/\r$/, "") }
/^---[ \t]*$/ { part++; next }
part != 1 { next }
/^disable-model-invocation:[ \t]*true/ { manual = " [manual]" }
/^description:/ { reading = 1; sub(/^description:[ \t]*([>|][-+]?)?[ \t]*/, ""); text = $0; next }
/^[A-Za-z_-]+:/ { reading = 0 }
reading { sub(/^[ \t]+/, ""); text = text (text == "" ? "" : " ") $0 }
END { show() }
function show() {
  if (name == "") return
  if (text ~ /^".*"$/) { text = substr(text, 2, length(text) - 2); gsub(/\\"/, "\"", text) }
  else if (text ~ /^\047.*\047$/) { text = substr(text, 2, length(text) - 2); gsub(/\047\047/, "\047", text) }
  print name manual ": " text
}' "$1"/*/SKILL.md
