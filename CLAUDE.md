# CLAUDE.md

Radar is a personal, local app that shows several ShipBench boards in one
browser window, one tab per registered repository. It is built for one
developer. The repository is public, but Radar is not packaged, published,
or supported. Don't commit anything machine-specific beyond the sample
paths already in the docs: no real registry, and no scratch or test output.

[DESIGN.md](DESIGN.md) is the source of truth for scope, decisions, and the
build order. Its "v1 plan" section lists the milestones (M0–M3) with
acceptance criteria. Read it before proposing structure, and update it in the
same change when a decision moves. Don't let the code and the design drift
apart silently.

## Commands

```sh
pnpm dev          # server (node --watch, --dev) + Vite on http://127.0.0.1:5173
pnpm build        # Vite build of the web app to dist/web
pnpm start        # build, then serve everything on http://127.0.0.1:4747
pnpm console      # quiet build, then serve with single-key commands (o/q/h)
pnpm shortcut     # desktop shortcut to scripts\radar.cmd, which runs `console`
pnpm radar add <path> [--key k] [--id id]   # register a project
pnpm radar move <key> <path>                # repair a moved repository
pnpm radar list                             # entries (tab order), availability, hidden
pnpm radar show <key> | hide <key>          # give a project a tab, or take it away
pnpm radar remove <key>                     # unregister (repo untouched)
pnpm typecheck    # server/CLI config, then src/web/tsconfig.json
pnpm lint         # Biome
pnpm check        # Biome format + lint + organize imports, writing fixes
pnpm test         # Vitest
```

Run `pnpm check`, `pnpm typecheck`, and `pnpm test` before calling work done.

To try Radar without touching your real registry, point `RADAR_HOME` at a
scratch directory holding a `registry.json`, and `RADAR_PORT` at a spare port.
The user often has their own `pnpm dev` running on 4747 and 5173, against
the real registry. For agent-run checks, use other ports: a spare
`RADAR_PORT`, and `vite --port <n>` in place of `pnpm dev`. Stop only the
processes you started, and find them by port. Don't use `timeout pnpm dev`
from Git Bash, which can leave the Node children running on Windows.

Console mode's key handling needs a real console (raw-mode stdin), which
agent shells don't have. To exercise it, launch `scripts\radar.cmd` in a
hidden window and write key events into that console with
`AttachConsole` + `WriteConsoleInput`. Never use SendKeys, which types into
whatever window has focus. Don't send `o` in tests: it opens a tab in the
user's real browser.

[registry.example.json](registry.example.json) is the maintained sample
registry, the equivalent of an `.env.example` file. When the registry format
changes, update it in the same change. `registry.test.ts` loads it through
the real parser.

## Layout

- `src/server/` — the HTTP server. Node runs these `.ts` files directly
  (type stripping), with no build step: only erasable syntax (no enums, no
  parameter properties), and relative imports keep their `.ts` extension.
- `src/cli/` — the `pnpm radar` registry command. Same rules as the server.
  The logic is `runCli()` in `commands.ts`, which tests call directly; `radar.ts`
  only wires in the process. Relative paths resolve from `INIT_CWD`, because
  pnpm runs scripts from the package directory.
- `src/shared/` — type-only declarations used by both the server and the web
  app (e.g. the `/api/projects` response). No runtime imports.
- `src/server/registration.ts` — the rules for adding and repairing
  entries, shared by the CLI and the registry API (`registryApi.ts`). Change
  a rule there, never in only one caller.
- `src/web/ProjectsPage.tsx` — the Projects page (`#/_projects`): tab order,
  repair, remove, add with preview and suggestions.
- `src/web/` — the React app, bundled by Vite, with its own
  `tsconfig.json`. Import only types from the `@shipbench/core` barrel here.
  Its adapters import `node:fs` and break the browser build, and Biome
  rejects them.
- Tests sit next to the code as `*.test.ts(x)`.

## Related repositories

- `../shipbench` — ShipBench itself (pnpm monorepo). Radar consumes the
  published `@shipbench/core` and `@shipbench/board` packages from npm,
  pinned to an exact version, never through a workspace link. Resolving from
  npm is part of the point (see DESIGN.md, "Why it lives outside the
  ShipBench repository").
  - `apps/cli/src/boardServer.ts` — the request handler Radar's API mirrors.
  - `apps/cli/src/tui/watch.ts` — the watcher pattern to reproduce.
  - `packages/board/src/standalone.tsx` — the CLI's `BoardAPI`, the model for
    Radar's per-project one.
- `../shipbench-harbor` — formerly the other external host of the board,
  retired in ShipBench 0.8.0. Radar is now the only outside consumer of
  `@shipbench/board`.

ShipBench changes go through that repo's normal process, because it is a
public package. When Radar work turns up a ShipBench bug or improvement,
don't patch `../shipbench` from here. Write it up for the user to file, and
record it under "Pending upstream" in DESIGN.md if Radar depends on it.

## Upgrading ShipBench

Radar has its own copy of ShipBench: the exact `@shipbench/core` and
`@shipbench/board` pins in `package.json`. The globally installed
`shipbench` CLI is separate, and upgrading it changes nothing here.

1. **Compare versions.** Check the latest on npm (`npm view
   @shipbench/board version`), Radar's pins, and `shipbench --version`.
   Radar should be at or ahead of the CLI the user's agents run (DESIGN.md,
   "Version skew").
2. **Read every changelog entry in between**, in `../shipbench`'s
   `packages/core/CHANGELOG.md` and `packages/board/CHANGELOG.md` (pull
   first). Note breaking changes, new error types, and anything touching
   `BoardAPI`, the sizing variables, key handling, or `navigation`.
3. **Diff the files Radar mirrors** since the last release Radar used:
   `apps/cli/src/boardServer.ts` (-> `src/server/projectApi.ts`, `http.ts`)
   and `packages/board/src/standalone.tsx` (-> `src/web/api.ts`). Copy
   fixes, such as how a cleared field crosses JSON.
4. **Upgrade both packages together, pinned exactly:**
   `pnpm add @shipbench/core@X.Y.Z @shipbench/board@X.Y.Z`.
5. **Adapt and test.** Fix any breaking change, add a test for each
   behaviour Radar now depends on, and run `pnpm check`, `pnpm typecheck`,
   and `pnpm test`.
6. **Browser re-check** on a scratch registry and spare port (see
   "Commands"): a short board with no page scroll, a long board with the
   tab bar and header pinned, the detail sidebar, a task left open on a
   hidden board, task URLs, the tab title, and no console errors.
7. **Check "Pending upstream"** in DESIGN.md: adopt anything that shipped
   and remove it from the list.
8. **Raise new options, don't adopt them silently.** A new board or core
   feature Radar could use (like 0.11.0's `navigation`) is the user's call.
9. **Record it** in DESIGN.md: a "What X.Y.Z changed for Radar" note under
   "What the published packages already provide", and the version in the
   Status line and the "still true at" line.
10. **Tell the user to restart** `pnpm dev`; the desktop launcher picks the
    upgrade up on its next start.

## Invariants

- Radar stores no tasks. All board writes go through `FsAdapter` into the
  registered repository's own `.shipbench/`.
- One server process, one `FsAdapter` per project, routed by project key
  under `/api/projects/:key/...`. No child processes or per-project ports.
- Boards stay mounted once opened; inactive ones are hidden with the `hidden`
  attribute, never `visibility` or off-screen positioning. The board
  (0.6.0+) skips keyboard shortcuts only for boards hidden by `hidden` or
  `display: none`. See DESIGN.md, "Mounting".
- The URL hash is `#/project[/task]` (`src/web/route.ts`). Each board's
  `navigation` (made once per project in `App.tsx`) keeps it in step; only
  the board on screen writes the URL. Don't pass the board a `back` hook:
  history is shared across projects.
- Radar owns the browser tab's title (`titleFor()` in `src/web/title.ts`);
  boards never get `documentTitle`, and pages don't set `document.title`
  themselves.
- One multiplexed SSE stream for all projects, never one per project, because
  of the browser's six-connection-per-origin limit. The browser side shares
  one `EventSource` (`src/web/events.ts`).
- The board fits under the tab bar through its own sizing variables,
  `--sb-viewport-h` and `--sb-sticky-top`, set on `.radar-board` in
  `src/web/radar.css`. Never override the board's rules by class name.
  Every board bump still gets a browser re-check ("Upgrading ShipBench",
  step 6).
- The server binds `127.0.0.1` on a fixed port and rejects requests with a bad
  `Host`/`Origin` or a non-JSON write (DESIGN.md, "The local server").
- Routes that start a process (`open-in-editor`, `src/server/editor.ts`)
  take a project key and act on the registry's path for it, never a path
  from the request. They spawn executables directly, with no shell. Tests
  pass `startRadar` a stub `openEditor` and never launch real programs.
- Registry entries are declarations; derived data goes in a separate,
  deletable cache file. UI preferences sit beside entries, not inside them.
- Registry writes go through `src/server/registryFile.ts` (`editRegistry`):
  edit the raw JSON (never re-serialize the parsed form, which drops unknown
  fields), validate with `parseRegistry`, and land by rename. The server
  learns about changes only by re-reading the file. Its watcher does that,
  and the registry API triggers the same reload after its own writes so its
  response is current.
- Tab order lives in `ui.order` and is applied by `inTabOrder()`. Anything
  that lists projects to the user uses it, not raw registry order.
- Registered and shown are separate: `ui.hidden` (read by `hiddenKeys()`)
  lists projects without a tab. Hidden projects stay registered, served, and
  watched; only the tab bar and board mounting skip them. Opening a hidden
  project by `#/key` restores its tab.
- Tests that need a live server use `startRadar({ port: 0, ... })` and the
  helpers in `src/server/testSupport.ts`. Tests that scaffold a project pass
  `SHIPBENCH_VERSION` from there to `initProject`; it's read from Radar's own
  `@shipbench/core` pin, so it never needs editing on upgrade.

## Environment

Windows, with PowerShell and Git Bash both available. Config lives in
`%APPDATA%\radar` (`RADAR_HOME` overrides it). Registry paths are
machine-local absolute paths.
