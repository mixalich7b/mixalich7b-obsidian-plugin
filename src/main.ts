import { Menu, Plugin, TAbstractFile, TFile } from "obsidian";
import { BookmarksController } from "./bookmarks";
import { formatModifiedTime } from "./date-format";
import { FileExplorerController } from "./file-explorer";
import { ModifiedTimeCache } from "./modified-time-cache";
import { normalizeData, PinStore } from "./pins";
import { RenderJob, RenderScheduler } from "./render-scheduler";

const EXTERNAL_CHANGE_POLL_INTERVAL_MS = 60 * 1000;
const RENDER_DEBOUNCE_MS = 200;
const MASS_RENDER_THRESHOLD = 50;

export default class Mixalich7bPlugin extends Plugin {
  private pins = new PinStore();
  private modifiedTimeCache!: ModifiedTimeCache;
  private scheduler!: RenderScheduler;
  private fileExplorer!: FileExplorerController;
  private bookmarks!: BookmarksController;
  private externalScanInFlight = false;

  async onload(): Promise<void> {
    await this.loadPluginData();

    this.modifiedTimeCache = new ModifiedTimeCache(this.app.vault);
    this.modifiedTimeCache.index();

    this.scheduler = new RenderScheduler((job) => this.render(job), RENDER_DEBOUNCE_MS);
    this.fileExplorer = new FileExplorerController({
      app: this.app,
      getModifiedLabel: (path) => this.getModifiedLabel(path),
      isPinned: (path) => this.pins.isPinned(path),
      onDomChanged: () => this.scheduler.queueFull(),
    });
    this.bookmarks = new BookmarksController({
      app: this.app,
      getModifiedLabel: (path) => this.getModifiedLabel(path),
      onDomChanged: () => this.scheduler.queueFull(),
    });

    this.registerVaultEvents();
    this.registerPinCommands();
    this.registerContextMenus();
    this.registerRefreshHooks();

    this.app.workspace.onLayoutReady(() => {
      this.fileExplorer.start();
      this.bookmarks.start();
      this.scheduler.queueFull();
    });
  }

  onunload(): void {
    this.fileExplorer?.stop();
    this.bookmarks?.stop();
    this.scheduler?.dispose();
  }

  private async loadPluginData(): Promise<void> {
    const data = normalizeData(await this.loadData());
    this.pins = new PinStore(data.pinnedFiles ?? []);
  }

  private async savePluginData(): Promise<void> {
    await this.saveData(this.pins.toData());
  }

  private registerVaultEvents(): void {
    this.registerEvent(this.app.vault.on("modify", (file) => {
      if (!isMarkdownFile(file)) {
        return;
      }

      this.modifiedTimeCache.update(file);
      this.scheduler.queuePath(file.path);
    }));

    this.registerEvent(this.app.vault.on("create", (file) => {
      if (!isMarkdownFile(file)) {
        return;
      }

      this.modifiedTimeCache.update(file);
      this.scheduler.queueFull();
    }));

    this.registerEvent(this.app.vault.on("delete", (file) => {
      const path = file.path;
      const removedFromPins = this.pins.remove(path);
      this.modifiedTimeCache.remove(path);

      if (removedFromPins) {
        void this.savePluginData();
        this.fileExplorer.requestPinnedSort();
      }

      this.scheduler.queueFull();
    }));

    this.registerEvent(this.app.vault.on("rename", (file, oldPath) => {
      let changedPins = false;

      if (isMarkdownFile(file)) {
        changedPins = this.pins.rename(oldPath, file.path);
        this.modifiedTimeCache.rename(oldPath, file);
      } else {
        changedPins = this.pins.remove(oldPath);
        this.modifiedTimeCache.remove(oldPath);
      }

      if (changedPins) {
        void this.savePluginData();
        this.fileExplorer.requestPinnedSort();
      }

      this.scheduler.queueFull();
    }));
  }

  private registerPinCommands(): void {
    this.addCommand({
      id: "pin-current-note",
      name: "Pin current note",
      checkCallback: (checking) => {
        const file = this.getActiveMarkdownFile();
        if (!file || this.pins.isPinned(file.path)) {
          return false;
        }

        if (!checking) {
          void this.setPinned(file, true);
        }

        return true;
      },
    });

    this.addCommand({
      id: "unpin-current-note",
      name: "Unpin current note",
      checkCallback: (checking) => {
        const file = this.getActiveMarkdownFile();
        if (!file || !this.pins.isPinned(file.path)) {
          return false;
        }

        if (!checking) {
          void this.setPinned(file, false);
        }

        return true;
      },
    });

    this.addCommand({
      id: "toggle-pin-current-note",
      name: "Toggle pin current note",
      checkCallback: (checking) => {
        const file = this.getActiveMarkdownFile();
        if (!file) {
          return false;
        }

        if (!checking) {
          void this.togglePinned(file);
        }

        return true;
      },
    });

  }

  private registerContextMenus(): void {
    this.registerEvent(this.app.workspace.on("file-menu", (menu, file) => {
      if (isMarkdownFile(file)) {
        this.addPinMenuItem(menu, file);
      }
    }));

    this.registerEvent(this.app.workspace.on("editor-menu", (menu, _editor, view) => {
      const file = typeof view === "object" && view !== null && "file" in view ? view.file : null;
      if (isMarkdownFile(file)) {
        this.addPinMenuItem(menu, file);
      }
    }));
  }

  private registerRefreshHooks(): void {
    this.registerEvent(this.app.workspace.on("layout-change", () => {
      this.scheduler.queueFull();
    }));

    this.registerDomEvent(document, "visibilitychange", () => {
      if (document.visibilityState === "visible") {
        void this.scanExternalChanges();
        this.scheduler.queueFull();
      }
    });

    this.registerInterval(window.setInterval(() => {
      void this.scanExternalChanges();
    }, EXTERNAL_CHANGE_POLL_INTERVAL_MS));
  }

  private addPinMenuItem(menu: Menu, file: TFile): void {
    const pinned = this.pins.isPinned(file.path);

    menu.addItem((item) => {
      item
        .setTitle(pinned ? "Unpin note" : "Pin note")
        .setIcon("pin")
        .onClick(() => {
          void this.setPinned(file, !pinned);
        });
    });
  }

  private async setPinned(file: TFile, pinned: boolean): Promise<void> {
    const changed = pinned ? this.pins.pin(file.path) : this.pins.unpin(file.path);
    if (!changed) {
      return;
    }

    await this.savePluginData();
    this.fileExplorer.requestPinnedSort();
    this.scheduler.queueFull();
  }

  private async togglePinned(file: TFile): Promise<void> {
    if (this.pins.isPinned(file.path)) {
      await this.setPinned(file, false);
    } else {
      await this.setPinned(file, true);
    }
  }

  private getActiveMarkdownFile(): TFile | null {
    const file = this.app.workspace.getActiveFile();
    return isMarkdownFile(file) ? file : null;
  }

  private getModifiedLabel(path: string): string | undefined {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!isMarkdownFile(file)) {
      return undefined;
    }

    return formatModifiedTime(this.modifiedTimeCache.getForFile(file));
  }

  private render(job: RenderJob): void {
    if (job.full) {
      this.fileExplorer.renderAll();
      this.bookmarks.renderAll();
      return;
    }

    this.fileExplorer.renderPaths(job.paths);
    this.bookmarks.renderPaths(job.paths);
  }

  private async scanExternalChanges(): Promise<void> {
    if (this.externalScanInFlight) {
      return;
    }

    this.externalScanInFlight = true;

    try {
      const changedPaths = await this.modifiedTimeCache.scanExternalChanges();
      if (changedPaths.length === 0) {
        return;
      }

      if (changedPaths.length > MASS_RENDER_THRESHOLD) {
        this.scheduler.queueFull();
      } else {
        this.scheduler.queuePaths(changedPaths);
      }
    } finally {
      this.externalScanInFlight = false;
    }
  }
}

function isMarkdownFile(file: TAbstractFile | null | undefined): file is TFile {
  return file instanceof TFile && file.extension === "md";
}
