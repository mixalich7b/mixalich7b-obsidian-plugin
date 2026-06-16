import { TFile, Vault } from "obsidian";

export class ModifiedTimeCache {
  private readonly mtimes = new Map<string, number>();

  constructor(private readonly vault: Vault) {}

  index(files = this.vault.getMarkdownFiles()): void {
    this.mtimes.clear();

    for (const file of files) {
      this.mtimes.set(file.path, file.stat.mtime);
    }
  }

  get(path: string): number | undefined {
    return this.mtimes.get(path);
  }

  getForFile(file: TFile): number {
    return this.mtimes.get(file.path) ?? file.stat.mtime;
  }

  update(file: TFile, mtime = file.stat.mtime): boolean {
    const previous = this.mtimes.get(file.path);
    if (previous === mtime) {
      return false;
    }

    this.mtimes.set(file.path, mtime);
    return true;
  }

  rename(oldPath: string, file: TFile): boolean {
    const previous = this.mtimes.get(oldPath);
    this.mtimes.delete(oldPath);
    this.mtimes.set(file.path, file.stat.mtime);
    return previous !== file.stat.mtime || oldPath !== file.path;
  }

  remove(path: string): boolean {
    return this.mtimes.delete(path);
  }

  async scanExternalChanges(): Promise<string[]> {
    const changedPaths = new Set<string>();
    const files = this.vault.getMarkdownFiles();
    const currentPaths = new Set<string>();

    for (const file of files) {
      currentPaths.add(file.path);
      const mtime = await this.readAdapterMtime(file);
      if (this.update(file, mtime)) {
        changedPaths.add(file.path);
      }
    }

    for (const cachedPath of Array.from(this.mtimes.keys())) {
      if (!currentPaths.has(cachedPath)) {
        this.mtimes.delete(cachedPath);
        changedPaths.add(cachedPath);
      }
    }

    return Array.from(changedPaths);
  }

  private async readAdapterMtime(file: TFile): Promise<number> {
    try {
      const stat = await this.vault.adapter.stat(file.path);
      return stat?.mtime ?? file.stat.mtime;
    } catch {
      return file.stat.mtime;
    }
  }
}
