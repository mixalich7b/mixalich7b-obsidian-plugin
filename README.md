# mixalich7b-plugin

Obsidian plugin for local vaults on macOS and Android. The plugin is mobile-compatible and must not rely on desktop-only Obsidian APIs.

## Features

- Shows compact last-modified time for markdown notes in File Explorer.
- Shows compact last-modified time for markdown bookmarks.
- Tracks changes made outside Obsidian with a 60-second vault scan.
- Pins markdown notes in File Explorer so they appear above folders and unpinned files.
- Stores only the internal pinned-file list; there is no settings tab.
- Keeps Obsidian's own filesystem and sort settings unchanged.

Date format:

- less than 1 hour: `N мин`;
- less than 24 hours: `N ч`;
- current year: `D MMM`;
- other year: `D MMM YYYY`.

Pinning works through `Pin current note`, `Unpin current note`, `Toggle pin current note`, and markdown-file context menus. Pins are stored as vault-relative markdown paths and are updated on rename or removed on delete.

## Implementation Notes

- Vault events (`modify`, `create`, `delete`, `rename`) are the primary update source.
- External edits are detected with `app.vault.adapter.stat(path)` on a 60-second interval and after visibility/layout refreshes.
- File Explorer and Bookmarks integration is isolated in adapter modules because the public Obsidian API does not expose all required data.
- Pinned File Explorer order is applied through Obsidian's internal sort hook when available, with CSS `order` as fallback for mounted DOM rows.

## Development

Install dependencies:

```bash
npm install
```

Run tests:

```bash
npm run test
```

Run TypeScript checks:

```bash
npm run typecheck
```

Build the plugin:

```bash
npm run build
```

Watch build:

```bash
npm run dev
```

More implementation notes are in `DOCUMENTATION.md`.
