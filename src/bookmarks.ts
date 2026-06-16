import { App, TFile } from "obsidian";

export interface BookmarksControllerOptions {
  app: App;
  getModifiedLabel(path: string): string | undefined;
  onDomChanged(): void;
}

interface BookmarkCandidate {
  file: TFile;
  title: string;
}

export class BookmarksController {
  private observer: MutationObserver | null = null;

  constructor(private readonly options: BookmarksControllerOptions) {}

  start(): void {
    this.renderAll();
  }

  stop(): void {
    this.disconnectObserver();
  }

  renderAll(): void {
    this.withPausedObserver(() => {
      const candidates = this.collectBookmarkCandidates();

      for (const root of this.findRoots()) {
        this.renderRoot(root, candidates);
      }
    });
  }

  renderPaths(paths: Iterable<string>): void {
    const pathSet = new Set(paths);
    if (pathSet.size === 0) {
      return;
    }

    this.withPausedObserver(() => {
      const candidates = this.collectBookmarkCandidates();

      for (const root of this.findRoots()) {
        for (const row of findBookmarkRows(root)) {
          const file = this.resolveBookmarkFile(row, candidates);
          if (file && pathSet.has(file.path)) {
            this.renderRow(row, file);
          }
        }
      }
    });
  }

  private renderRoot(root: HTMLElement, candidates: Map<string, TFile | null>): void {
    for (const row of findBookmarkRows(root)) {
      const file = this.resolveBookmarkFile(row, candidates);
      if (file) {
        this.renderRow(row, file);
      } else {
        removeDirectChild(row, "mixalich7b-modified-time");
      }
    }
  }

  private renderRow(row: HTMLElement, file: TFile): void {
    row.classList.add("mixalich7b-bookmark-title");
    row.dataset.mixalich7bPath = file.path;

    const timeEl = ensureDirectChild(row, "mixalich7b-modified-time", () => {
      const el = document.createElement("span");
      el.classList.add("mixalich7b-modified-time", "mixalich7b-bookmark-time");
      el.setAttribute("aria-hidden", "true");
      return el;
    });

    timeEl.textContent = this.options.getModifiedLabel(file.path) ?? "";
  }

  private resolveBookmarkFile(row: HTMLElement, candidates: Map<string, TFile | null>): TFile | null {
    const pathFile = this.resolvePathFromAttributes(row);
    if (pathFile) {
      return pathFile;
    }

    const previousPath = row.dataset.mixalich7bPath;
    if (previousPath) {
      const file = this.fileFromPath(previousPath);
      if (file) {
        return file;
      }
    }

    const title = extractBookmarkTitle(row);
    if (!title) {
      return null;
    }

    return candidates.get(title) ?? null;
  }

  private resolvePathFromAttributes(row: HTMLElement): TFile | null {
    const attrNames = ["data-path", "data-href", "href"];

    for (const attrName of attrNames) {
      const file = this.fileFromPathLike(row.getAttribute(attrName));
      if (file) {
        return file;
      }
    }

    for (const el of row.querySelectorAll<HTMLElement>("[data-path], [data-href], [href]")) {
      for (const attrName of attrNames) {
        const file = this.fileFromPathLike(el.getAttribute(attrName));
        if (file) {
          return file;
        }
      }
    }

    return null;
  }

  private fileFromPathLike(value: string | null): TFile | null {
    if (!value) {
      return null;
    }

    const cleanValue = safeDecodeURIComponent(value)
      .replace(/^#/, "")
      .split("?")[0]
      .split("#")[0]
      .replace(/^\/+/, "");

    return this.fileFromPath(cleanValue);
  }

  private fileFromPath(path: string): TFile | null {
    const file = this.options.app.vault.getAbstractFileByPath(path);
    if (file instanceof TFile && file.extension === "md") {
      return file;
    }

    return null;
  }

  private collectBookmarkCandidates(): Map<string, TFile | null> {
    const byTitle = new Map<string, TFile | null>();

    for (const candidate of this.readBookmarkCandidates()) {
      addUniqueCandidate(byTitle, candidate.title, candidate.file);
      addUniqueCandidate(byTitle, candidate.file.basename, candidate.file);
    }

    return byTitle;
  }

  private readBookmarkCandidates(): BookmarkCandidate[] {
    const result: BookmarkCandidate[] = [];
    const items = getBookmarkItems(this.options.app);

    const visit = (item: unknown): void => {
      if (!isRecord(item)) {
        return;
      }

      if (item.type === "file" && typeof item.path === "string") {
        const file = this.fileFromPath(item.path);
        if (file) {
          result.push({
            file,
            title: typeof item.title === "string" && item.title.trim() ? item.title.trim() : file.basename,
          });
        }
      }

      for (const key of ["items", "children"]) {
        const children = item[key];
        if (Array.isArray(children)) {
          for (const child of children) {
            visit(child);
          }
        }
      }
    };

    for (const item of items) {
      visit(item);
    }

    return result;
  }

  private findRoots(): HTMLElement[] {
    const roots = new Set<HTMLElement>();

    for (const leaf of this.options.app.workspace.getLeavesOfType("bookmarks")) {
      const containerEl = getViewContainer(leaf.view);
      if (containerEl) {
        roots.add(containerEl);
      }
    }

    for (const root of document.querySelectorAll<HTMLElement>(".workspace-leaf-content[data-type='bookmarks']")) {
      roots.add(root);
    }

    return Array.from(roots);
  }

  private withPausedObserver(action: () => void): void {
    this.disconnectObserver();

    try {
      action();
    } finally {
      this.connectObserver();
    }
  }

  private connectObserver(): void {
    if (typeof MutationObserver === "undefined") {
      return;
    }

    const roots = this.findRoots();
    if (roots.length === 0) {
      return;
    }

    this.observer = new MutationObserver(() => {
      this.options.onDomChanged();
    });

    for (const root of roots) {
      this.observer.observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["data-path", "data-href", "href", "class"],
      });
    }
  }

  private disconnectObserver(): void {
    this.observer?.disconnect();
    this.observer = null;
  }
}

function findBookmarkRows(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(".tree-item-self, .bookmark-item"));
}

function extractBookmarkTitle(row: HTMLElement): string | null {
  const titleEl = Array.from(row.children).find((child): child is HTMLElement => {
    return child instanceof HTMLElement && (
      child.classList.contains("tree-item-inner") ||
      child.classList.contains("bookmark-title")
    );
  });

  const source = titleEl ?? row;
  const clone = source.cloneNode(true);
  if (!(clone instanceof HTMLElement)) {
    return null;
  }

  for (const ownedEl of clone.querySelectorAll(".mixalich7b-modified-time")) {
    ownedEl.remove();
  }

  const title = clone.textContent?.trim();
  return title ? title : null;
}

function ensureDirectChild(parent: HTMLElement, className: string, create: () => HTMLElement): HTMLElement {
  const existing = findDirectChild(parent, className);
  if (existing) {
    return existing;
  }

  const created = create();
  parent.appendChild(created);
  return created;
}

function removeDirectChild(parent: HTMLElement, className: string): void {
  findDirectChild(parent, className)?.remove();
}

function findDirectChild(parent: HTMLElement, className: string): HTMLElement | null {
  return Array.from(parent.children).find((child): child is HTMLElement => {
    return child instanceof HTMLElement && child.classList.contains(className);
  }) ?? null;
}

function addUniqueCandidate(map: Map<string, TFile | null>, title: string, file: TFile): void {
  const normalized = title.trim();
  if (!normalized) {
    return;
  }

  if (!map.has(normalized)) {
    map.set(normalized, file);
    return;
  }

  if (map.get(normalized) !== file) {
    map.set(normalized, null);
  }
}

function getBookmarkItems(app: App): unknown[] {
  const appInternal = app as unknown as {
    internalPlugins?: {
      plugins?: {
        bookmarks?: {
          instance?: unknown;
        };
      };
    };
  };

  const instance = appInternal.internalPlugins?.plugins?.bookmarks?.instance;
  if (!isRecord(instance)) {
    return [];
  }

  const candidates = [
    instance.items,
    isRecord(instance.bookmarks) ? instance.bookmarks.items : undefined,
    isRecord(instance.data) ? instance.data.items : undefined,
    isRecord(instance.settings) ? instance.settings.items : undefined,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  return [];
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function getViewContainer(view: unknown): HTMLElement | null {
  if (typeof view !== "object" || view === null || !("containerEl" in view)) {
    return null;
  }

  const containerEl = (view as { containerEl?: unknown }).containerEl;
  return containerEl instanceof HTMLElement ? containerEl : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
