import { describe, expect, it } from "vitest";
import { formatModifiedTime } from "../src/date-format";

describe("formatModifiedTime", () => {
  const now = new Date("2026-06-17T12:00:00+03:00").getTime();

  it("formats recent changes in minutes", () => {
    expect(formatModifiedTime(now - 30 * 1000, now)).toBe("1 мин");
    expect(formatModifiedTime(now - 59 * 60 * 1000, now)).toBe("59 мин");
  });

  it("formats changes under a day in hours", () => {
    expect(formatModifiedTime(now - 60 * 60 * 1000, now)).toBe("1 ч");
    expect(formatModifiedTime(now - 23 * 60 * 60 * 1000, now)).toBe("23 ч");
  });

  it("formats older changes in current year without year", () => {
    const mtime = new Date("2026-05-10T10:00:00+03:00").getTime();
    expect(formatModifiedTime(mtime, now)).toBe("10 мая");
  });

  it("formats changes from another year with year", () => {
    const mtime = new Date("2025-12-10T10:00:00+03:00").getTime();
    expect(formatModifiedTime(mtime, now)).toBe("10 дек. 2025");
  });
});
