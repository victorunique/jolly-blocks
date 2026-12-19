import type { Action } from '../game/model.ts';

export const TAP_MAX_MS = 220;
export const TAP_MAX_DISTANCE_PX = 8;
export const AXIS_LOCK_PX = 12;
export const AXIS_DOMINANCE_RATIO = 1.25;

interface ActiveGesture {
  pointerId: number;
  startX: number;
  startY: number;
  startTimeMs: number;
  cellSize: number;
  token: number;
  maxDistance: number;
  axis: 'none' | 'horizontal' | 'vertical';
  horizStepsApplied: number;
  vertStepsApplied: number;
}

export class BoardGestureRecogniser {
  private readonly activePointers = new Set<number>();
  private gesture: ActiveGesture | null = null;
  private cancelledUntilAllUp = false;

  public onPointerDown(
    pointerId: number,
    x: number,
    y: number,
    nowMs: number,
    cellSize: number,
    token: number,
  ): void {
    this.activePointers.add(pointerId);
    if (this.activePointers.size > 1) {
      this.gesture = null;
      this.cancelledUntilAllUp = true;
      return;
    }
    if (this.cancelledUntilAllUp) return;
    this.gesture = {
      pointerId,
      startX: x,
      startY: y,
      startTimeMs: nowMs,
      cellSize: Math.max(12, cellSize),
      token,
      maxDistance: 0,
      axis: 'none',
      horizStepsApplied: 0,
      vertStepsApplied: 0,
    };
  }

  public onPointerMove(pointerId: number, x: number, y: number, currentToken: number): Action[] {
    const g = this.gesture;
    if (!g || g.pointerId !== pointerId || g.token !== currentToken || this.cancelledUntilAllUp) {
      return [];
    }
    const dx = x - g.startX;
    const dy = y - g.startY;
    g.maxDistance = Math.max(g.maxDistance, Math.hypot(dx, dy));
    if (g.axis === 'none') {
      g.axis = detectAxisLock(dx, dy);
    }
    if (g.axis === 'horizontal') {
      return applyHorizontalDrag(g, dx);
    }
    if (g.axis === 'vertical') {
      return applyVerticalDrag(g, dy);
    }
    return [];
  }

  public onPointerUp(pointerId: number, nowMs: number, currentToken: number): Action[] {
    this.activePointers.delete(pointerId);
    const g = this.gesture;
    if (this.activePointers.size === 0) {
      this.cancelledUntilAllUp = false;
    }
    if (!g || g.pointerId !== pointerId) {
      return [];
    }
    this.gesture = null;
    if (
      g.token === currentToken &&
      g.axis === 'none' &&
      nowMs - g.startTimeMs <= TAP_MAX_MS &&
      g.maxDistance <= TAP_MAX_DISTANCE_PX
    ) {
      return ['ROTATE_CW'];
    }
    return [];
  }

  public onPointerCancel(pointerId: number): void {
    this.activePointers.delete(pointerId);
    if (this.gesture?.pointerId === pointerId) {
      this.gesture = null;
    }
    if (this.activePointers.size === 0) {
      this.cancelledUntilAllUp = false;
    }
  }

  public cancelAll(): void {
    this.gesture = null;
    this.activePointers.clear();
    this.cancelledUntilAllUp = false;
  }
}

function detectAxisLock(dx: number, dy: number): 'none' | 'horizontal' | 'vertical' {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax >= AXIS_LOCK_PX && ax >= ay * AXIS_DOMINANCE_RATIO) {
    return 'horizontal';
  }
  if (ay >= AXIS_LOCK_PX && ay >= ax * AXIS_DOMINANCE_RATIO) {
    return 'vertical';
  }
  return 'none';
}

function applyHorizontalDrag(g: ActiveGesture, dx: number): Action[] {
  const sign = dx < 0 ? -1 : 1;
  const abs = Math.abs(dx);
  const targetMagnitude =
    abs < AXIS_LOCK_PX ? 0 : 1 + Math.floor((abs - AXIS_LOCK_PX) / g.cellSize);
  const targetSteps = sign * targetMagnitude;
  const diff = targetSteps - g.horizStepsApplied;
  g.horizStepsApplied = targetSteps;
  const actions: Action[] = [];
  const action: Action = diff > 0 ? 'RIGHT' : 'LEFT';
  for (let i = 0; i < Math.abs(diff); i++) {
    actions.push(action);
  }
  return actions;
}

function applyVerticalDrag(g: ActiveGesture, dy: number): Action[] {
  if (dy <= 0) return [];
  const targetSteps = Math.floor(dy / g.cellSize);
  const diff = targetSteps - g.vertStepsApplied;
  if (diff <= 0) return [];
  g.vertStepsApplied = targetSteps;
  const actions: Action[] = [];
  for (let i = 0; i < diff; i++) {
    actions.push('SOFT_STEP');
  }
  return actions;
}
