import { App, setIcon, TFile } from "obsidian";

const FILE_TITLE_SELECTOR = ".tree-item-self.nav-file-title[data-path], .nav-file-title[data-path]";
const LIST_CONTAINER_SELECTOR = ".nav-files-container, .nav-folder-children, .tree-item-children";
const TREE_ITEM_SELECTOR = ".tree-item.nav-file, .tree-item.nav-folder";

export interface FileExplorerControllerOptions {
  app: App;
  getModifiedLabel(path: string): string | undefined;
  isPinned(path: string): boolean;
  onDomChanged(): void;
}

export class FileExplorerController {
  private observer: MutationObserver | null = null;
  private delayedSortAnimationFrame: number | null = null;
  private delayedSortTimeouts: number[] = [];

  constructor(private readonly options: FileExplorerControllerOptions) {}

  start(): void {
    this.renderAll();
  }

  stop(): void {
    this.cancelDelayedPinnedSort();
    this.disconnectObserver();
  }

  renderAll(): void {
    this.withPausedObserver(() => {
      for (const root of this.findRoots()) {
        this.renderRoot(root);
      }
    });
    this.scheduleDelayedPinnedSort();
  }

  renderPaths(paths: Iterable<string>): void {
    const pathSet = new Set(paths);
    if (pathSet.size === 0) {
      return;
    }

    this.withPausedObserver(() => {
      const affectedContainers = new Set<HTMLElement>();

      for (const root of this.findRoots()) {
        for (const titleEl of findFileTitleElements(root)) {
          const file = this.resolveFile(titleEl);
          if (!file || !pathSet.has(file.path)) {
            continue;
          }

          this.renderFileTitle(titleEl, file);

          const container = findSortableContainer(titleEl);
          if (container) {
            affectedContainers.add(container);
          }
        }
      }

      for (const container of affectedContainers) {
        this.sortPinnedChildren(container);
      }
    });
    this.scheduleDelayedPinnedSort();
  }

  private renderRoot(root: HTMLElement): void {
    for (const titleEl of findFileTitleElements(root)) {
      const file = this.resolveFile(titleEl);
      if (file) {
        this.renderFileTitle(titleEl, file);
      }
    }

    this.sortPinnedInRoot(root);
  }

  private renderFileTitle(titleEl: HTMLElement, file: TFile): void {
    titleEl.classList.add("mixalich7b-file-title");
    titleEl.dataset.mixalich7bPath = file.path;

    const label = this.options.getModifiedLabel(file.path);
    const timeEl = ensureDirectChild(titleEl, "mixalich7b-modified-time", () => {
      const el = document.createElement("span");
      el.classList.add("mixalich7b-modified-time", "mixalich7b-file-explorer-time");
      el.setAttribute("aria-hidden", "true");
      return el;
    });
    timeEl.textContent = label ?? "";

    const pinned = this.options.isPinned(file.path);
    titleEl.classList.toggle("mixalich7b-pinned", pinned);

    const existingPin = findDirectChild(titleEl, "mixalich7b-pin-indicator");
    if (!pinned) {
      existingPin?.remove();
      return;
    }

    if (existingPin) {
      return;
    }

    const pinEl = document.createElement("span");
    pinEl.classList.add("mixalich7b-pin-indicator");
    pinEl.setAttribute("aria-hidden", "true");
    setIcon(pinEl, "pin");

    const innerEl = findTitleInner(titleEl);
    titleEl.insertBefore(pinEl, innerEl ?? titleEl.firstChild);
  }

  private resolveFile(titleEl: HTMLElement): TFile | null {
    const path = titleEl.getAttribute("data-path") ?? titleEl.dataset.mixalich7bPath;
    if (!path) {
      return null;
    }

    const file = this.options.app.vault.getAbstractFileByPath(path);
    if (file instanceof TFile && file.extension === "md") {
      return file;
    }

    return null;
  }

  private sortPinnedInRoot(root: HTMLElement): void {
    const containers = new Set<HTMLElement>();

    if (isListContainer(root)) {
      containers.add(root);
    }

    for (const titleEl of findFileTitleElements(root)) {
      const container = findSortableContainer(titleEl);
      if (container) {
        containers.add(container);
      }
    }

    for (const container of containers) {
      this.sortPinnedChildren(container);
    }
  }

  private sortPinnedInAllRoots(): void {
    this.withPausedObserver(() => {
      for (const root of this.findRoots()) {
        this.sortPinnedInRoot(root);
      }
    });
  }

  private sortPinnedChildren(container: HTMLElement): void {
    const children = Array.from(container.children).filter((child): child is HTMLElement => child instanceof HTMLElement);
    let hasPinnedItems = false;
    let hasFileItems = false;

    for (const child of children) {
      const pinned = this.isPinnedFileItem(child);
      const isFileItem = findOwnFileTitle(child) !== null;

      child.classList.toggle("mixalich7b-pinned-item", pinned);

      if (pinned) {
        hasPinnedItems = true;
      }

      if (isFileItem) {
        hasFileItems = true;
      }
    }

    container.classList.toggle("mixalich7b-pin-sort-container", hasFileItems && hasPinnedItems);
  }

  private isPinnedFileItem(item: HTMLElement): boolean {
    const titleEl = findOwnFileTitle(item);
    if (!titleEl) {
      return false;
    }

    const file = this.resolveFile(titleEl);
    return file ? this.options.isPinned(file.path) : false;
  }

  private findRoots(): HTMLElement[] {
    const roots = new Set<HTMLElement>();

    for (const leaf of this.options.app.workspace.getLeavesOfType("file-explorer")) {
      const containerEl = getViewContainer(leaf.view);
      const navContainer = containerEl?.querySelector<HTMLElement>(".nav-files-container");
      if (navContainer) {
        roots.add(navContainer);
      } else if (containerEl) {
        roots.add(containerEl);
      }
    }

    for (const root of document.querySelectorAll<HTMLElement>(".nav-files-container")) {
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
        attributeFilter: ["data-path", "class"],
      });
    }
  }

  private disconnectObserver(): void {
    this.observer?.disconnect();
    this.observer = null;
  }

  private scheduleDelayedPinnedSort(): void {
    this.cancelDelayedPinnedSort();

    if (typeof requestAnimationFrame !== "undefined") {
      this.delayedSortAnimationFrame = requestAnimationFrame(() => {
        this.delayedSortAnimationFrame = null;
        this.sortPinnedInAllRoots();
      });
    }

    for (const delayMs of [50, 250, 1000]) {
      const timeout = window.setTimeout(() => {
        this.delayedSortTimeouts = this.delayedSortTimeouts.filter((id) => id !== timeout);
        this.sortPinnedInAllRoots();
      }, delayMs);

      this.delayedSortTimeouts.push(timeout);
    }
  }

  private cancelDelayedPinnedSort(): void {
    if (this.delayedSortAnimationFrame !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(this.delayedSortAnimationFrame);
      this.delayedSortAnimationFrame = null;
    }

    for (const timeout of this.delayedSortTimeouts) {
      window.clearTimeout(timeout);
    }

    this.delayedSortTimeouts = [];
  }
}

function findFileTitleElements(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FILE_TITLE_SELECTOR));
}

function findOwnFileTitle(item: HTMLElement): HTMLElement | null {
  if (item.matches(FILE_TITLE_SELECTOR)) {
    return item;
  }

  for (const titleEl of item.querySelectorAll<HTMLElement>(FILE_TITLE_SELECTOR)) {
    if (findSortableItem(titleEl) === item) {
      return titleEl;
    }
  }

  return null;
}

function findSortableContainer(titleEl: HTMLElement): HTMLElement | null {
  const item = findSortableItem(titleEl);
  const container = item?.parentElement;
  return container && isSortableContainer(container) ? container : null;
}

function findSortableItem(titleEl: HTMLElement): HTMLElement | null {
  const treeItem = titleEl.closest<HTMLElement>(TREE_ITEM_SELECTOR);
  if (treeItem) {
    return treeItem;
  }

  let current: HTMLElement | null = titleEl;
  while (current !== null && current.parentElement !== null) {
    const parent: HTMLElement = current.parentElement;
    if (isListContainer(parent)) {
      return current;
    }

    current = parent;
  }

  return null;
}

function isListContainer(el: HTMLElement): boolean {
  return el.matches(LIST_CONTAINER_SELECTOR);
}

function isSortableContainer(el: HTMLElement): boolean {
  if (isListContainer(el)) {
    return true;
  }

  return Array.from(el.children).some((child) => {
    return child instanceof HTMLElement && child.matches(TREE_ITEM_SELECTOR);
  });
}

function findTitleInner(titleEl: HTMLElement): HTMLElement | null {
  return Array.from(titleEl.children).find((child): child is HTMLElement => {
    return child instanceof HTMLElement && (
      child.classList.contains("tree-item-inner") ||
      child.classList.contains("nav-file-title-content")
    );
  }) ?? null;
}

function findDirectChild(parent: HTMLElement, className: string): HTMLElement | null {
  return Array.from(parent.children).find((child): child is HTMLElement => {
    return child instanceof HTMLElement && child.classList.contains(className);
  }) ?? null;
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

function getViewContainer(view: unknown): HTMLElement | null {
  if (typeof view !== "object" || view === null || !("containerEl" in view)) {
    return null;
  }

  const containerEl = (view as { containerEl?: unknown }).containerEl;
  return containerEl instanceof HTMLElement ? containerEl : null;
}
