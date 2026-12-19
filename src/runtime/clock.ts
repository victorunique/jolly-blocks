import { MAX_FRAME_STEP_MS } from '../game/rules.ts';

export class LogicalClock {
  private running = false;
  private lastTimestampMs: number | null = null;
  private remainderMs = 0;

  public start(nowMs: number): void {
    this.running = true;
    this.lastTimestampMs = nowMs;
  }

  public pause(): void {
    this.running = false;
    this.lastTimestampMs = null;
  }

  public reset(): void {
    this.running = false;
    this.lastTimestampMs = null;
    this.remainderMs = 0;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public sample(nowMs: number): number {
    if (!this.running || this.lastTimestampMs === null) {
      return 0;
    }
    const rawDelta = Math.max(0, nowMs - this.lastTimestampMs);
    this.lastTimestampMs = nowMs;
    const clamped = Math.min(rawDelta, MAX_FRAME_STEP_MS);
    const total = clamped + this.remainderMs;
    const wholeMs = Math.min(MAX_FRAME_STEP_MS, Math.floor(total + 1e-9));
    this.remainderMs = Math.max(0, total - wholeMs);
    return wholeMs;
  }
}
