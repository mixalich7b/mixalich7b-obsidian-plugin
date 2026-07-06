import { describe, expect, it } from "vitest";
import { prioritizePinnedMarkdownItems } from "../src/file-explorer-sort";

describe("prioritizePinnedMarkdownItems", () => {
  it("moves pinned markdown files before folders and unpinned files", () => {
    const folder = { path: "Folder" };
    const pinned = { path: "Pinned.md" };
    const unpinned = { path: "Unpinned.md" };
    const items = [folder, unpinned, pinned];

    const result = prioritizePinnedMarkdownItems(items, (path) => path === "Pinned.md");

    expect(result).toEqual([pinned, folder, unpinned]);
    expect(items).toEqual([folder, unpinned, pinned]);
  });

  it("preserves relative order inside pinned and unpinned groups", () => {
    const firstPinned = { path: "B.md" };
    const secondPinned = { path: "A.md" };
    const firstOther = { path: "Folder" };
    const secondOther = { path: "C.md" };
    const items = [firstOther, firstPinned, secondOther, secondPinned];

    const result = prioritizePinnedMarkdownItems(items, (path) => path === "A.md" || path === "B.md");

    expect(result).toEqual([firstPinned, secondPinned, firstOther, secondOther]);
    expect(items).toEqual([firstOther, firstPinned, secondOther, secondPinned]);
  });

  it("supports Obsidian internal items with nested file paths", () => {
    const folderItem = { file: { path: "Folder" } };
    const pinnedItem = { file: { path: "Nested/Pinned.md" } };
    const unpinnedItem = { file: { path: "Nested/Other.md" } };
    const items = [folderItem, unpinnedItem, pinnedItem];

    const result = prioritizePinnedMarkdownItems(items, (path) => path === "Nested/Pinned.md");

    expect(result).toEqual([pinnedItem, folderItem, unpinnedItem]);
    expect(items).toEqual([folderItem, unpinnedItem, pinnedItem]);
  });

  it("does not move pinned non-markdown paths", () => {
    const image = { path: "Pinned.png" };
    const note = { path: "Note.md" };
    const items = [note, image];

    const result = prioritizePinnedMarkdownItems(items, (path) => path === "Pinned.png");

    expect(result).toBe(items);
    expect(result).toEqual([note, image]);
  });
});
