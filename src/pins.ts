export interface MixalichPluginData {
  pinnedFiles?: string[];
}

export class PinStore {
  private readonly pinnedFiles = new Set<string>();

  constructor(initialPinnedFiles: string[] = []) {
    this.replace(initialPinnedFiles);
  }

  replace(paths: string[]): void {
    this.pinnedFiles.clear();

    for (const path of paths) {
      const normalized = normalizePath(path);
      if (normalized) {
        this.pinnedFiles.add(normalized);
      }
    }
  }

  list(): string[] {
    return Array.from(this.pinnedFiles);
  }

  toData(): MixalichPluginData {
    return {
      pinnedFiles: this.list(),
    };
  }

  isPinned(path: string): boolean {
    return this.pinnedFiles.has(normalizePath(path));
  }

  pin(path: string): boolean {
    const normalized = normalizePath(path);
    if (!normalized || this.pinnedFiles.has(normalized)) {
      return false;
    }

    this.pinnedFiles.add(normalized);
    return true;
  }

  unpin(path: string): boolean {
    return this.pinnedFiles.delete(normalizePath(path));
  }

  toggle(path: string): boolean {
    return this.isPinned(path) ? this.unpin(path) : this.pin(path);
  }

  rename(oldPath: string, newPath: string): boolean {
    const oldNormalized = normalizePath(oldPath);
    const newNormalized = normalizePath(newPath);

    if (!this.pinnedFiles.has(oldNormalized)) {
      return false;
    }

    this.pinnedFiles.delete(oldNormalized);
    if (newNormalized) {
      this.pinnedFiles.add(newNormalized);
    }

    return true;
  }

  remove(path: string): boolean {
    return this.unpin(path);
  }

  removeMissing(existingPaths: Set<string>): boolean {
    let changed = false;

    for (const path of Array.from(this.pinnedFiles)) {
      if (!existingPaths.has(path)) {
        this.pinnedFiles.delete(path);
        changed = true;
      }
    }

    return changed;
  }
}

export function normalizeData(data: unknown): MixalichPluginData {
  if (!isRecord(data) || !Array.isArray(data.pinnedFiles)) {
    return { pinnedFiles: [] };
  }

  return {
    pinnedFiles: data.pinnedFiles.filter((path): path is string => typeof path === "string"),
  };
}

function normalizePath(path: string): string {
  return path.trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
