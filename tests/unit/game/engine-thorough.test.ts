import { describe, expect, it } from 'vitest';
import { createRun, step } from '../../../src/game/engine.ts';
import {
  BOARD_SIZE,
  BOARD_WIDTH,
  DIFFICULTY_CONFIG,
  DIFFICULTY_ORDER,
  WALL_KICK_OFFSETS,
} from '../../../src/game/rules.ts';
import { addScoreSaturated, scoreLock } from '../../../src/game/scoring.ts';
import type { Action, GameCommand, Run } from '../../../src/game/model.ts';

function cmd(run: Run, action: Action, atMs: number, seq: number): GameCommand {
  return { runId: run.runId, pieceToken: run.active.token, atMs, seq, action };
}

describe('thorough engine, rules, and scoring mutation-killing tests', () => {
  it('verifies exact difficulty timing constants and wall kick offset order', () => {
    expect(DIFFICULTY_ORDER).toEqual(['Easy', 'Normal', 'Hard', 'Expert']);
    expect(DIFFICULTY_CONFIG).toEqual({
      Easy: { initialMs: 1200, minMs: 320, lockDelayMs: 800 },
      Normal: { initialMs: 850, minMs: 170, lockDelayMs: 650 },
      Hard: { initialMs: 570, minMs: 100, lockDelayMs: 500 },
      Expert: { initialMs: 360, minMs: 65, lockDelayMs: 350 },
    });
    expect(WALL_KICK_OFFSETS).toEqual([
      [0, 0],
      [-1, 0],
      [1, 0],
      [-2, 0],
      [2, 0],
      [0, -1],
      [-1, -1],
      [1, -1],
      [0, -2],
      [0, -3],
    ]);
  });

  it('verifies combo >= 3 multiplication and extreme level score saturation', () => {
    const nonEmpty = new Uint8Array(BOARD_SIZE);
    nonEmpty[179] = 1;
    // comboBeforeLock = 2 => nextCombo = 3 => comboBase = 30 * 2 = 60; lineBase = 100 => 160 * 2 = 320
    expect(scoreLock(2, 2, 1, nonEmpty)).toEqual({
      points: 320,
      nextCombo: 3,
      allClear: false,
    });
    // Extreme level saturates cleanly at MAX_SAFE_INTEGER
    expect(scoreLock(Number.MAX_SAFE_INTEGER, 0, 1, nonEmpty).points).toBe(
      Number.MAX_SAFE_INTEGER,
    );
    expect(addScoreSaturated(Number.MAX_SAFE_INTEGER - 5, 5)).toBe(Number.MAX_SAFE_INTEGER);
    expect(addScoreSaturated(10, -5)).toBe(10);
  });

  it('emits exact domain events for move, rotate, hold, soft drop, hard drop, clear, level up, and end', () => {
    const run = createRun({ runId: 'e1', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    const moved = step(run, 10, [
      cmd(run, 'LEFT', 2, 1),
      cmd(run, 'RIGHT', 4, 2),
      cmd(run, 'ROTATE_CW', 6, 3),
      cmd(run, 'SOFT_STEP', 8, 4),
    ]);
    expect(moved.kind).toBe('live');
    if (moved.kind !== 'live') return;
    expect(moved.events).toEqual([
      { type: 'MOVED' },
      { type: 'MOVED' },
      { type: 'ROTATED' },
      { type: 'DROPPED', cells: 1, hard: false },
    ]);
    expect(moved.run.activeElapsedMs).toBe(10);
    expect(moved.run.gravityMsUsed).toBe(2);

    const held = step(moved.run, 0, [cmd(moved.run, 'HOLD', 0, 5)]);
    expect(held.kind).toBe('live');
    if (held.kind === 'live') {
      expect(held.events).toEqual([{ type: 'HELD' }]);
      expect(held.run.gravityMsUsed).toBe(0);
      expect(held.run.lockMsUsed).toBe(0);
      expect(held.run.lockResets).toBe(0);
    }
  });

  it('resets lock timer on valid grounded move up to 8 times and preserves non-full rows on compact', () => {
    const base = createRun({ runId: 'e2', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    const board = new Uint8Array(BOARD_SIZE);
    // Row 19 full except cols 3,4,5; Row 18 has a marker at col 0
    for (let x = 0; x < BOARD_WIDTH; x++) {
      if (x < 3 || x > 5) board[19 * BOARD_WIDTH + x] = 3;
    }
    board[18 * BOARD_WIDTH + 0] = 7;

    // Grounded Dash at (2, 19) isn't valid; test lock reset on empty floor first
    const grounded: Run = {
      ...base,
      active: { id: 2, token: 1, rotation: 0, x: 3, y: 19 },
      phase: { kind: 'LOCK_DELAY' },
      lockMsUsed: 400,
      lockResets: 7,
    };
    const r8 = step(grounded, 100, [cmd(grounded, 'LEFT', 0, 1)]);
    expect(r8.kind).toBe('live');
    if (r8.kind !== 'live') return;
    expect(r8.run.lockResets).toBe(8);
    expect(r8.run.lockMsUsed).toBe(100);

    // 9th move does NOT reset lockMsUsed
    const r9 = step(r8.run, 10, [cmd(r8.run, 'RIGHT', 0, 2)]);
    expect(r9.kind).toBe('live');
    if (r9.kind !== 'live') return;
    expect(r9.run.lockResets).toBe(8);
    expect(r9.run.lockMsUsed).toBe(110);

    // Now test row compaction + LEVEL_UP (7 -> 8 lines)
    const clearSetup: Run = {
      ...base,
      board,
      lines: 7,
      active: { id: 2, token: 2, rotation: 0, x: 3, y: 18 },
      phase: { kind: 'FALLING' },
    };
    const cleared = step(clearSetup, 0, [cmd(clearSetup, 'HARD_DROP', 0, 1)]);
    expect(cleared.kind).toBe('live');
    if (cleared.kind !== 'live') return;
    expect(cleared.events).toEqual([
      { type: 'DROPPED', cells: 1, hard: true },
      { type: 'LOCKED' },
      { type: 'CLEARED', count: 1, bonus: 100, allClear: false, combo: 1 },
      { type: 'LEVEL_UP' },
    ]);
    // Marker from row 18 col 0 compacted down to row 19 col 0
    expect(cleared.run.board[19 * BOARD_WIDTH + 0]).toBe(7);
    expect(cleared.run.board[18 * BOARD_WIDTH + 0]).toBe(0);
    expect(cleared.run.lines).toBe(8);
    expect(cleared.run.score).toBe(102);
  });

  it('orders same-ms commands deterministically (SOFT_STEP before LEFT/RIGHT before others, then seq)', () => {
    const run = createRun({ runId: 'e3', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    // Put commands in reverse order at same atMs=1
    const res = step(run, 1, [
      cmd(run, 'ROTATE_CW', 1, 3),
      cmd(run, 'RIGHT', 1, 2),
      cmd(run, 'SOFT_STEP', 1, 1),
    ]);
    expect(res.kind).toBe('live');
    if (res.kind === 'live') {
      expect(res.events).toEqual([
        { type: 'DROPPED', cells: 1, hard: false },
        { type: 'MOVED' },
        { type: 'ROTATED' },
      ]);
    }
  });

  it('does not lock early on grounded SOFT_STEP and transitions to LOCK_DELAY on gravity landing', () => {
    const run = createRun({ runId: 'e4', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    const nearFloor: Run = {
      ...run,
      active: { id: 2, token: 1, rotation: 0, x: 3, y: 18 },
      gravityMsUsed: 849,
      phase: { kind: 'FALLING' },
    };
    const landed = step(nearFloor, 1, []);
    expect(landed.kind).toBe('live');
    if (landed.kind !== 'live') return;
    expect(landed.run.active.y).toBe(19);
    expect(landed.run.phase.kind).toBe('LOCK_DELAY');

    const softAtBottom = step(landed.run, 0, [cmd(landed.run, 'SOFT_STEP', 0, 1)]);
    expect(softAtBottom.kind).toBe('live');
    if (softAtBottom.kind === 'live') {
      expect(softAtBottom.run.phase.kind).toBe('LOCK_DELAY');
      expect(softAtBottom.run.score).toBe(0);
      expect(softAtBottom.events).toEqual([]);
    }
  });
});
