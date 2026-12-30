#!/usr/bin/env bash
#
# Before each turn: say where this branch stands against the default branch and
# the few branches that moved lately (at most 8, from the last 7 days).
#
# The remote is fetched only when the last fetch is over 10 minutes old, or
# when CATCHUP_FETCH=1 asks for it now: with 800+ remote branches, a fetch and
# a look at every one of them on every prompt cost more than it told.
#
# Several sessions work this repository at once, each on its own branch, so a
# branch can fall behind between one prompt and the next — behind the default
# branch, and behind a sibling that touched the same files. Fetching is
# read-only and cannot lose work; deciding whether to merge is left to the
# session, which knows what is half-finished. Any failure here is silent — a
# branch check must never be the reason a turn does not start.
#
# The same check is owed again by hand before every commit: the rule in
# AGENTS.md §11 and docs/DESIGN.md §4.
set -uo pipefail

root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
cd "$root" || exit 0

# Everything the remote has, branches gone included. --git-path, since in a
# worktree .git is a file and FETCH_HEAD lives elsewhere.
fetched=$(git rev-parse --git-path FETCH_HEAD 2>/dev/null)
if [ "${CATCHUP_FETCH:-}" = "1" ] || [ -z "$(find "$fetched" -mmin -10 2>/dev/null)" ]; then
  git fetch --quiet --prune origin >/dev/null 2>&1 || exit 0
fi

# The default branch, asked of the remote rather than assumed.
ref=$(git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null)
if [ -z "${ref:-}" ]; then
  git remote set-head origin -a >/dev/null 2>&1
  ref=$(git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null)
fi

here=$(git rev-parse --abbrev-ref HEAD 2>/dev/null) || exit 0
[ "$here" = "HEAD" ] && exit 0

lines=""
if [ -n "${ref:-}" ]; then
  behind=$(git rev-list --count "HEAD..$ref" 2>/dev/null) || behind=0
  ahead=$(git rev-list --count "$ref..HEAD" 2>/dev/null) || ahead=0
  if [ "$here" = "${ref#origin/}" ]; then
    lines="On the default branch ($here): $behind behind and $ahead ahead of $ref."
  else
    lines="$here is $behind behind and $ahead ahead of the default branch $ref."
  fi
fi

# The branches that moved lately and have commits this one lacks, newest work
# named. 12 are listed so that 8 are left once HEAD, the default branch and this
# branch's own copy are passed over.
moved=""
looked=0
since=$(( $(date +%s) - 7 * 86400 ))
while read -r at b; do
  case "$b" in ""|origin|origin/HEAD|"$ref"|"origin/$here") continue ;; esac
  [ "$at" -ge "$since" ] || break
  [ "$looked" -lt 8 ] || break
  looked=$((looked + 1))
  n=$(git rev-list --count "HEAD..$b" 2>/dev/null) || continue
  [ "$n" -gt 0 ] || continue
  subjects=$(git log --format='%s' -3 "HEAD..$b" 2>/dev/null | sed 's/^/    - /')
  moved="$moved
  $b has $n commit(s) this branch does not:
$subjects"
done < <(git for-each-ref --sort=-committerdate --count=12 --format='%(committerdate:unix) %(refname:short)' refs/remotes/origin 2>/dev/null)

if [ -n "$moved" ]; then
  note="Branch check: $lines
Recent branches with work not here:$moved
Read what arrived and merge what relates before changing shared files — and again before every commit."
elif [ -n "$lines" ]; then
  note="Branch check: $lines No recent branch has work this one lacks."
else
  note="Branch check: no recent branch has work this one lacks."
fi

# jq is not on every PC (it is not on J's); node is.
if command -v jq >/dev/null 2>&1; then
  jq -nc --arg c "$note" '{hookSpecificOutput:{hookEventName:"UserPromptSubmit",additionalContext:$c}}'
else
  NOTE="$note" node -e 'console.log(JSON.stringify({hookSpecificOutput:{hookEventName:"UserPromptSubmit",additionalContext:process.env.NOTE}}))' 2>/dev/null
fi
exit 0
