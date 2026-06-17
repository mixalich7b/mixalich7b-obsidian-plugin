# mixalich7b-plugin

Obsidian plugin for local vaults on macOS and Android.

## Features

- Shows compact last-modified time for markdown notes in File Explorer.
- Shows compact last-modified time for markdown bookmarks.
- Tracks changes made outside Obsidian with a 60-second vault scan.
- Pins markdown notes in File Explorer so they appear above folders and unpinned files.
- Stores only the internal pinned-file list; there is no settings tab.

Date format:

- less than 1 hour: `N мин`;
- less than 24 hours: `N ч`;
- current year: `D MMM`;
- other year: `D MMM YYYY`.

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
