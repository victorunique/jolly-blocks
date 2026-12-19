export const HORIZONTAL_DELAY_MS = 150;
export const HORIZONTAL_INTERVAL_MS = 55;

export type HorizontalDirection = 'LEFT' | 'RIGHT';

export class RepeatController {
  private readonly pressedHorizontal: HorizontalDirection[] = [];
  private horizElapsedMs = 0;
  private horizRepeating = false;
  private horizToken: number | null = null;

  private softDropHeld = false;
  private softDropElapsedMs = 0;
  private softDropToken: number | null = null;

  public pressHorizontal(dir: HorizontalDirection, token: number): boolean {
    if (!this.pressedHorizontal.includes(dir)) {
      this.pressedHorizontal.push(dir);
    } else {
      this.moveToBack(dir);
    }
    this.horizElapsedMs = 0;
    this.horizRepeating = false;
    this.horizToken = token;
    return true;
  }

  public releaseHorizontal(dir: HorizontalDirection): void {
    const idx = this.pressedHorizontal.indexOf(dir);
    if (idx === -1) return;
    const wasActive = idx === this.pressedHorizontal.length - 1;
    this.pressedHorizontal.splice(idx, 1);
    if (wasActive && this.pressedHorizontal.length > 0) {
      this.horizElapsedMs = 0;
      this.horizRepeating = false;
    }
  }

  public pressSoftDrop(token: number): boolean {
    this.softDropHeld = true;
    this.softDropElapsedMs = 0;
    this.softDropToken = token;
    return true;
  }

  public releaseSoftDrop(): void {
    this.softDropHeld = false;
    this.softDropElapsedMs = 0;
    this.softDropToken = null;
  }

  public cancelForPieceChange(): void {
    this.horizToken = null;
    this.softDropToken = null;
  }

  public clearAll(): void {
    this.pressedHorizontal.length = 0;
    this.horizElapsedMs = 0;
    this.horizRepeating = false;
    this.horizToken = null;
    this.softDropHeld = false;
    this.softDropElapsedMs = 0;
    this.softDropToken = null;
  }

  public advanceHorizontal(deltaMs: number, currentToken: number): HorizontalDirection[] {
    const active = this.pressedHorizontal[this.pressedHorizontal.length - 1];
    if (!active || this.horizToken !== currentToken || deltaMs <= 0) {
      return [];
    }
    const emitted: HorizontalDirection[] = [];
    this.horizElapsedMs += deltaMs;
    if (!this.horizRepeating && this.horizElapsedMs >= HORIZONTAL_DELAY_MS) {
      this.horizElapsedMs -= HORIZONTAL_DELAY_MS;
      this.horizRepeating = true;
      emitted.push(active);
    }
    while (this.horizRepeating && this.horizElapsedMs >= HORIZONTAL_INTERVAL_MS) {
      this.horizElapsedMs -= HORIZONTAL_INTERVAL_MS;
      emitted.push(active);
    }
    return emitted;
  }

  public advanceSoftDrop(deltaMs: number, intervalMs: number, currentToken: number): number {
    if (!this.softDropHeld || this.softDropToken !== currentToken || deltaMs <= 0) {
      return 0;
    }
    this.softDropElapsedMs += deltaMs;
    let steps = 0;
    while (this.softDropElapsedMs >= intervalMs) {
      this.softDropElapsedMs -= intervalMs;
      steps += 1;
    }
    return steps;
  }

  private moveToBack(dir: HorizontalDirection): void {
    const idx = this.pressedHorizontal.indexOf(dir);
    if (idx !== -1) {
      this.pressedHorizontal.splice(idx, 1);
      this.pressedHorizontal.push(dir);
    }
  }
}
