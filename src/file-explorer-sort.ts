export function prioritizePinnedMarkdownItems<T>(items: T[], isPinned: (path: string) => boolean): T[] {
  const pinnedItems: T[] = [];
  const otherItems: T[] = [];

  for (const item of items) {
    const path = getSortableItemPath(item);
    if (path && isMarkdownPath(path) && isPinned(path)) {
      pinnedItems.push(item);
    } else {
      otherItems.push(item);
    }
  }

  if (pinnedItems.length === 0) {
    return items;
  }

  return [...pinnedItems, ...otherItems];
}

function getSortableItemPath(item: unknown): string | null {
  if (!isObjectLike(item)) {
    return null;
  }

  const directPath = getStringProperty(item, "path");
  if (directPath) {
    return directPath;
  }

  const filePath = getPathFromNestedObject(item, "file");
  if (filePath) {
    return filePath;
  }

  const infoPath = getPathFromNestedObject(item, "info");
  if (infoPath) {
    return infoPath;
  }

  return null;
}

function getPathFromNestedObject(item: Record<string, unknown>, key: string): string | null {
  const nested = item[key];
  if (!isObjectLike(nested)) {
    return null;
  }

  const nestedPath = getStringProperty(nested, "path");
  if (nestedPath) {
    return nestedPath;
  }

  const nestedFile = nested.file;
  if (isObjectLike(nestedFile)) {
    return getStringProperty(nestedFile, "path");
  }

  return null;
}

function getStringProperty(item: Record<string, unknown>, key: string): string | null {
  const value = item[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function isObjectLike(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isMarkdownPath(path: string): boolean {
  return path.toLowerCase().endsWith(".md");
}
