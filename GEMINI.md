# Builder: Gemini / Neon entry point

This folder is the whole Builder. Open it on its own; you do not need the parent folder.
Read **AGENTS.md** first (§2b is the quick reference). It is the contract; this file only points.

## Where things are
- Builder page: `/builder`, code in `src/features/studio/`
- Chats and lanes: `src/features/agents/` · Models: `src/features/models/`
- Optional simulators: `src/systems/<id>/`, loaded on demand, never imported by the core
- PC helper: `helper/` · Tests: `tests/` · Design rules: `docs/DESIGN.md`

## Reaching another project
Only when the task names one. Look it up, then open that one folder:
- `../agents/project-repos.json`: each project's source folder
- `../agents/model-folders.json`: each project's model folders

Never scan `..` or the other `work-*` checkouts.

## Commands
```
npm.cmd run typecheck
npm.cmd run test:changed
npm.cmd run build      # set POLIO_TURBO_ROOT to the parent folder first
```
Never run `npm ci` in a `work-*` checkout; its packages are shared.

## Coordinating (only if you hold the Neon seat)
- Rules: `../handovers/COORDINATOR-PLAYBOOK.md` · Live state: `../handovers/HANDOVER.json`
- Solved problems, before changing a subsystem: `../knowledge/INDEX.md`

## Talking to J
`✓` done · `→` running or next · `?` needs J. One subject a line, plain words,
no file names, hashes or lane codes. Screenshots for anything visual.
