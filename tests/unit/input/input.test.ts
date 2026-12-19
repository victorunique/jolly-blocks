import { describe, expect, it } from 'vitest';
import { BoardGestureRecogniser } from '../../../src/input/gestures.ts';
import { RepeatController } from '../../../src/input/repeat.ts';

describe('RepeatController DAS/ARR and token binding (AC13)', () => {
  it('waits 150ms then repeats every 55ms, with last-pressed direction winning', () => {
    const repeat = new RepeatController();
    repeat.pressHorizontal('LEFT', 1);
    expect(repeat.advanceHorizontal(149, 1)).toEqual([]);
    expect(repeat.advanceHorizontal(1, 1)).toEqual(['LEFT']);
    expect(repeat.advanceHorizontal(110, 1)).toEqual(['LEFT', 'LEFT']);

    // Pressing RIGHT overrides LEFT and restarts delay
    repeat.pressHorizontal('RIGHT', 1);
    expect(repeat.advanceHorizontal(149, 1)).toEqual([]);
    expect(repeat.advanceHorizontal(1, 1)).toEqual(['RIGHT']);

    // Releasing RIGHT returns to LEFT with fresh delay
    repeat.releaseHorizontal('RIGHT');
    expect(repeat.advanceHorizontal(149, 1)).toEqual([]);
    expect(repeat.advanceHorizontal(1, 1)).toEqual(['LEFT']);
  });

  it('cancels repeat across piece token change until key is re-pressed', () => {
    const repeat = new RepeatController();
    repeat.pressHorizontal('LEFT', 1);
    repeat.pressSoftDrop(1);
    repeat.cancelForPieceChange();
    expect(repeat.advanceHorizontal(300, 2)).toEqual([]);
    expect(repeat.advanceSoftDrop(200, 45, 2)).toBe(0);
  });
});

describe('BoardGestureRecogniser touch thresholds (AC14, AC32)', () => {
  it('recognises quick tap within 220ms and <=8px as ROTATE_CW', () => {
    const g = new BoardGestureRecogniser();
    g.onPointerDown(1, 100, 100, 0, 28, 1);
    expect(g.onPointerMove(1, 105, 104, 1)).toEqual([]);
    expect(g.onPointerUp(1, 120, 1)).toEqual(['ROTATE_CW']);
  });

  it('ignores dead-zone movement (10px then back) and slow taps (>220ms)', () => {
    const g = new BoardGestureRecogniser();
    g.onPointerDown(1, 100, 100, 0, 28, 1);
    g.onPointerMove(1, 110, 100, 1);
    g.onPointerMove(1, 100, 100, 1);
    expect(g.onPointerUp(1, 100, 1)).toEqual([]);

    g.onPointerDown(2, 100, 100, 0, 28, 1);
    expect(g.onPointerUp(2, 300, 1)).toEqual([]);
  });

  it('locks horizontal axis at 12px/1.25x and steps per cell width without rotating on lift (UI-UX 7.3)', () => {
    const g = new BoardGestureRecogniser();
    g.onPointerDown(1, 100, 100, 0, 28, 1);
    // 40px right, 4px down with cellSize 28 -> 2 steps right, no rotate on lift
    expect(g.onPointerMove(1, 140, 104, 1)).toEqual(['RIGHT', 'RIGHT']);
    expect(g.onPointerUp(1, 150, 1)).toEqual([]);
  });

  it('triggers soft drop per cell downward, ignores upward flicks, and cancels on second finger', () => {
    const g = new BoardGestureRecogniser();
    g.onPointerDown(1, 100, 100, 0, 28, 1);
    expect(g.onPointerMove(1, 100, 157, 1)).toEqual(['SOFT_STEP', 'SOFT_STEP']);
    expect(g.onPointerUp(1, 160, 1)).toEqual([]);

    // Upward flick does nothing
    g.onPointerDown(2, 100, 100, 0, 28, 1);
    expect(g.onPointerMove(2, 100, 40, 1)).toEqual([]);
    expect(g.onPointerUp(2, 100, 1)).toEqual([]);

    // Multi-touch cancels until all pointers up
    g.onPointerDown(3, 100, 100, 0, 28, 1);
    g.onPointerDown(4, 150, 100, 10, 28, 1);
    expect(g.onPointerMove(3, 140, 100, 1)).toEqual([]);
    expect(g.onPointerUp(3, 50, 1)).toEqual([]);
    expect(g.onPointerUp(4, 60, 1)).toEqual([]);

    // Pointer cancel & cancelAll reset gesture cleanly
    g.onPointerDown(5, 100, 100, 0, 28, 1);
    g.onPointerCancel(5);
    expect(g.onPointerUp(5, 20, 1)).toEqual([]);
    g.onPointerDown(6, 100, 100, 0, 28, 1);
    g.cancelAll();
    expect(g.onPointerUp(6, 20, 1)).toEqual([]);
  });
});
