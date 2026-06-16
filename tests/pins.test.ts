import { describe, expect, it } from "vitest";
import { normalizeData, PinStore } from "../src/pins";

describe("PinStore", () => {
  it("pins and unpins files", () => {
    const pins = new PinStore();

    expect(pins.pin("A.md")).toBe(true);
    expect(pins.pin("A.md")).toBe(false);
    expect(pins.isPinned("A.md")).toBe(true);

    expect(pins.unpin("A.md")).toBe(true);
    expect(pins.unpin("A.md")).toBe(false);
    expect(pins.isPinned("A.md")).toBe(false);
  });

  it("renames pinned paths", () => {
    const pins = new PinStore(["A.md"]);

    expect(pins.rename("A.md", "Folder/B.md")).toBe(true);
    expect(pins.isPinned("A.md")).toBe(false);
    expect(pins.isPinned("Folder/B.md")).toBe(true);
  });

  it("toggles pin state", () => {
    const pins = new PinStore();

    expect(pins.toggle("A.md")).toBe(true);
    expect(pins.isPinned("A.md")).toBe(true);
    expect(pins.toggle("A.md")).toBe(true);
    expect(pins.isPinned("A.md")).toBe(false);
  });

  it("removes missing pins", () => {
    const pins = new PinStore(["A.md", "B.md"]);

    expect(pins.removeMissing(new Set(["B.md"]))).toBe(true);
    expect(pins.list()).toEqual(["B.md"]);
  });

  it("normalizes persisted data", () => {
    expect(normalizeData({ pinnedFiles: ["A.md", 1, null] })).toEqual({ pinnedFiles: ["A.md"] });
    expect(normalizeData(null)).toEqual({ pinnedFiles: [] });
  });
});
