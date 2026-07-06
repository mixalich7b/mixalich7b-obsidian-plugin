# AGENTS.md

## Project

This repository contains the Obsidian plugin `mixalich7b-plugin`.

The plugin has two user-facing features:

- show compact last-modified time for markdown notes in File Explorer and Bookmarks;
- pin markdown notes so they appear at the top of their parent File Explorer list, above folders and unpinned files.

The plugin is intended to work on macOS and Android. It must not become desktop-only.

## Important Constraints

- Do not add a settings tab or user-facing plugin settings unless the user explicitly asks for it.
- The only persisted plugin data is the internal `pinnedFiles` list saved through `loadData()` / `saveData()`.
- External file changes must be handled. Keep the polling interval at `60000` ms or higher.
- Use Obsidian vault events as the primary update source: `modify`, `create`, `delete`, `rename`.
- Use debounce for UI rerenders. Avoid doing heavy DOM work directly in event handlers or `MutationObserver` callbacks.
- Do not rename files or change the filesystem to implement pin sorting.
- Do not physically reorder File Explorer DOM nodes for pin sorting. Use CSS classes and `order` so `unpin` falls back to Obsidian's own sort order.
- Keep DOM and Obsidian-internal API access isolated in adapter modules.

## Code Map

- `src/main.ts` wires plugin lifecycle, vault events, commands, context menus, polling, and render scheduling.
- `src/date-format.ts` contains pure date formatting logic.
- `src/modified-time-cache.ts` maintains cached `mtime` values and scans external changes through `vault.adapter.stat`.
- `src/render-scheduler.ts` debounces path-specific and full rerenders.
- `src/pins.ts` contains pure pin storage logic and persisted-data normalization.
- `src/file-explorer.ts` handles File Explorer DOM integration, modified-time labels, pin indicators, and pinned CSS ordering.
- `src/file-explorer-sort.ts` contains pure helpers for stable pinned-file prioritization inside Obsidian File Explorer sort results.
- `src/bookmarks.ts` handles Bookmarks DOM integration and internal bookmark-data lookup.
- `styles.css` contains all UI styling for modified times and pin indicators.
- `DOCUMENTATION.md` is the user/developer documentation.
- `README.md` is the short project overview and development command reference.

## Date Formatting Rules

`formatModifiedTime(mtime, now)` must produce:

- less than 1 hour: `N мин`;
- less than 24 hours: `N ч`;
- current year: `D MMM`;
- other year: `D MMM YYYY`.

Use `Intl.DateTimeFormat("ru-RU", ...)`. Recent files should never display `0 мин`; use at least `1 мин`.

## Pin Behavior

- Pins apply only to markdown files.
- Pin keys are vault-relative file paths.
- On rename, update a pinned markdown path.
- On delete, remove the path from pins.
- If a pinned markdown file is renamed to a non-markdown file, remove the pin.
- Pinned files are visually ordered at the top of their current parent File Explorer list via CSS `order`.
- Preserve Obsidian's relative order among pinned files.
- Prefer Obsidian's File Explorer internal sort hook when available: wrap `getSortedFolderItems`, then stably move pinned markdown items before folders and unpinned entries inside that returned parent list.
- Keep CSS `order` fallback classes for already-rendered DOM rows and for Obsidian versions where the internal sort hook is unavailable.

## DOM Integration Notes

File Explorer and Bookmarks do not expose all needed behavior through stable public APIs. Treat these files as fragile integration adapters:

- `src/file-explorer.ts`
- `src/bookmarks.ts`
- `styles.css`

When changing selectors or File Explorer ordering classes, manually test in Obsidian. Check root files, nested folders, long filenames, collapsed/expanded folders, and mobile layout.

File Explorer may wrap `.tree-item.nav-file` and `.tree-item.nav-folder` nodes in classless containers. Treat a parent with direct `.tree-item` children as a sortable container even if it has no Obsidian class.

The modified-time element must stay visually pinned to the right side of the row and must not break normal clicks or touch targets. Keep `pointer-events: none` for plugin-owned passive labels.

MutationObserver callbacks in File Explorer and Bookmarks must only schedule debounced rerenders. Avoid direct heavy DOM scans in observer callbacks.

For Bookmarks, prefer internal bookmark data when available, but keep DOM attribute/title fallback resolution because the public API is incomplete.

## External Change Handling

- Initial `mtime` values come from `app.vault.getMarkdownFiles()` and `TFile.stat.mtime`.
- External scans compare cached values with `app.vault.adapter.stat(path)?.mtime`.
- Full rerender is reserved for broad UI changes or large external scan batches; path-specific updates should rerender only affected rows.
- `visibilitychange` and `layout-change` hooks exist to refresh after mobile/background pauses without lowering the 60-second polling interval.

## Commands

Install dependencies:

```bash
npm install
```

Run checks:

```bash
npm run test
npm run typecheck
npm run build
```

Watch build:

```bash
npm run dev
```

`main.js` is generated by the build. Do not edit it manually.

## Verification Expectations

For logic-only changes, run:

```bash
npm run test
npm run typecheck
```

For plugin/runtime changes, also run:

```bash
npm run build
```

For DOM integration changes, add a note in the final response if manual Obsidian verification was not performed. The important manual checks are:

- modified time appears in File Explorer root;
- modified time appears in nested folders;
- modified time appears for markdown Bookmarks;
- external file edits are reflected within 60 seconds;
- pin/unpin works through commands and context menus;
- pinned notes appear above folders and unpinned files;
- long filenames still truncate correctly;
- layout remains usable on Android.

## Documentation

Update `DOCUMENTATION.md` when user-visible behavior changes.

Update this file when implementation constraints, architecture, verification expectations, or code ownership notes change.
