export interface RenderJob {
  full: boolean;
  paths: string[];
}

export class RenderScheduler {
  private readonly pendingPaths = new Set<string>();
  private pendingFullRender = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly callback: (job: RenderJob) => void,
    private readonly delayMs = 200,
  ) {}

  queuePath(path: string): void {
    if (!path || this.pendingFullRender) {
      return;
    }

    this.pendingPaths.add(path);
    this.schedule();
  }

  queuePaths(paths: Iterable<string>): void {
    if (this.pendingFullRender) {
      return;
    }

    for (const path of paths) {
      if (path) {
        this.pendingPaths.add(path);
      }
    }

    if (this.pendingPaths.size > 0) {
      this.schedule();
    }
  }

  queueFull(): void {
    this.pendingFullRender = true;
    this.pendingPaths.clear();
    this.schedule();
  }

  flush(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    if (!this.pendingFullRender && this.pendingPaths.size === 0) {
      return;
    }

    const job: RenderJob = {
      full: this.pendingFullRender,
      paths: this.pendingFullRender ? [] : Array.from(this.pendingPaths),
    };

    this.pendingFullRender = false;
    this.pendingPaths.clear();
    this.callback(job);
  }

  dispose(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    this.pendingFullRender = false;
    this.pendingPaths.clear();
  }

  private schedule(): void {
    if (this.timer !== null) {
      return;
    }

    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, this.delayMs);
  }
}
