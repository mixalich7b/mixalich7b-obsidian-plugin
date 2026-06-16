import { describe, expect, it, vi } from "vitest";
import { RenderJob, RenderScheduler } from "../src/render-scheduler";

describe("RenderScheduler", () => {
  it("debounces path renders", () => {
    vi.useFakeTimers();
    const jobs: RenderJob[] = [];
    const scheduler = new RenderScheduler((job) => jobs.push(job), 200);

    scheduler.queuePath("A.md");
    scheduler.queuePath("B.md");
    vi.advanceTimersByTime(199);
    expect(jobs).toEqual([]);

    vi.advanceTimersByTime(1);
    expect(jobs).toEqual([{ full: false, paths: ["A.md", "B.md"] }]);

    scheduler.dispose();
    vi.useRealTimers();
  });

  it("lets full render supersede path renders", () => {
    vi.useFakeTimers();
    const jobs: RenderJob[] = [];
    const scheduler = new RenderScheduler((job) => jobs.push(job), 200);

    scheduler.queuePath("A.md");
    scheduler.queueFull();
    vi.advanceTimersByTime(200);

    expect(jobs).toEqual([{ full: true, paths: [] }]);

    scheduler.dispose();
    vi.useRealTimers();
  });
});
