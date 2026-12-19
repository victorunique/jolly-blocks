import { describe, expect, it } from 'vitest';
import { createRun, step } from '../../../src/game/engine.ts';
import { assertRunInvariants } from '../../../src/game/invariants.ts';
import { BOARD_SIZE, BOARD_WIDTH } from '../../../src/game/rules.ts';
import type { Action, GameCommand, Run } from '../../../src/game/model.ts';

function cmd(run: Run, action: Action, atMs: number, seq: number): GameCommand {
  return { runId: run.runId, pieceToken: run.active.token, atMs, seq, action };
}

function fillRows(rows: readonly number[], exceptCols: readonly number[] = []): Uint8Array {
  const board = new Uint8Array(BOARD_SIZE);
  for (const r of rows) {
    for (let c = 0; c < BOARD_WIDTH; c++) {
      if (!exceptCols.includes(c)) {
        board[r * BOARD_WIDTH + c] = 1;
      }
    }
  }
  return board;
}

describe('game engine deterministic transitions (AC04-AC10, AC12, AC28, AC29)', () => {
  it('initialises seed 1 run with Dash active at (3,2), next=[6,5], bag=[3,7,4,8,1]', () => {
    const run = createRun({ runId: 'r1', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    assertRunInvariants(run);
    expect(run.active).toEqual({ id: 2, token: 1, rotation: 0, x: 3, y: 2 });
    expect(run.next).toEqual([6, 5]);
    expect(run.bag).toEqual([3, 7, 4, 8, 1]);
    expect(run.rngState).toBe(632435482);
  });

  it('drops Dash on Normal at exact t=850ms (still y=2 at 849ms)', () => {
    const run = createRun({ runId: 'r1', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    const t849 = step(run, 849, []);
    expect(t849.kind).toBe('live');
    if (t849.kind === 'live') {
      expect(t849.run.active.y).toBe(2);
      const t850 = step(t849.run, 1, []);
      expect(t850.kind).toBe('live');
      if (t850.kind === 'live') {
        expect(t850.run.active.y).toBe(3);
        expect(t850.run.score).toBe(0);
        assertRunInvariants(t850.run);
      }
    }
  });

  it('awards 34 points on immediate Dash hard drop and 32 points on soft 2 + hard 15 (PRD 5.3)', () => {
    const run = createRun({ runId: 'r1', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    const hard = step(run, 1, [cmd(run, 'HARD_DROP', 0, 1)]);
    expect(hard.kind).toBe('live');
    if (hard.kind === 'live') {
      expect(hard.run.score).toBe(34);
      expect(hard.run.active.id).toBe(6);
      assertRunInvariants(hard.run);
    }

    const comboSteps = step(run, 3, [
      cmd(run, 'SOFT_STEP', 0, 1),
      cmd(run, 'SOFT_STEP', 1, 2),
      cmd(run, 'HARD_DROP', 2, 3),
    ]);
    expect(comboSteps.kind).toBe('live');
    if (comboSteps.kind === 'live') {
      expect(comboSteps.run.score).toBe(32);
      assertRunInvariants(comboSteps.run);
    }
  });

  it('follows exact Hold rules: empty consumes next, second blocked, unlocked after lock', () => {
    const run = createRun({ runId: 'r1', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    const h1 = step(run, 1, [cmd(run, 'HOLD', 0, 1)]);
    expect(h1.kind).toBe('live');
    if (h1.kind !== 'live') return;

    expect(h1.run.active.id).toBe(6);
    expect(h1.run.hold).toBe(2);
    expect(h1.run.next).toEqual([5, 3]);
    expect(h1.run.holdUsed).toBe(true);

    // Second hold before lock is ignored
    const h2 = step(h1.run, 1, [cmd(h1.run, 'HOLD', 0, 2)]);
    expect(h2.kind).toBe('live');
    if (h2.kind !== 'live') return;
    expect(h2.run.active.id).toBe(6);
    expect(h2.run.hold).toBe(2);

    // Lock piece 6 -> piece 5 spawns -> hold re-enabled -> swap with 2 without consuming queue
    const locked = step(h2.run, 1, [cmd(h2.run, 'HARD_DROP', 0, 3)]);
    expect(locked.kind).toBe('live');
    if (locked.kind !== 'live') return;
    expect(locked.run.active.id).toBe(5);
    expect(locked.run.holdUsed).toBe(false);

    const h3 = step(locked.run, 1, [cmd(locked.run, 'HOLD', 0, 4)]);
    expect(h3.kind).toBe('live');
    if (h3.kind !== 'live') return;
    expect(h3.run.active.id).toBe(2);
    expect(h3.run.hold).toBe(5);
    expect(h3.run.next).toEqual([3, 7]);
    expect(h3.run.holdUsed).toBe(true);
    assertRunInvariants(h3.run);
  });

  it('enforces 8 lock-delay resets, pauses lock timer in mid-air, and does not reset on wall bump', () => {
    const base = createRun({ runId: 'r1', nickname: 'Player', difficulty: 'Easy', seed: 1 });
    // Put Dash grounded at (0, 19) against left wall
    const grounded: Run = {
      ...base,
      active: { id: 2, token: 1, rotation: 0, x: 0, y: 19 },
      phase: { kind: 'LOCK_DELAY' },
      lockMsUsed: 799,
      lockResets: 0,
    };

    // Wall bump at t=0 does not reset lockMsUsed; advancing 1ms locks
    const bumped = step(grounded, 1, [cmd(grounded, 'LEFT', 0, 1)]);
    expect(bumped.kind).toBe('live');
    if (bumped.kind === 'live') {
      expect(bumped.events.some((e) => e.type === 'LOCKED')).toBe(true);
    }

    // 8 resets exhausted on Normal (650ms): 600ms used, move off ledge pauses, re-ground + 50ms locks
    const ledgeBoard = new Uint8Array(BOARD_SIZE);
    ledgeBoard[18 * BOARD_WIDTH + 3] = 1;
    const onLedge: Run = {
      ...base,
      difficulty: 'Normal',
      board: ledgeBoard,
      active: { id: 2, token: 1, rotation: 0, x: 3, y: 17 },
      phase: { kind: 'LOCK_DELAY' },
      lockMsUsed: 600,
      lockResets: 8,
    };

    // Move right off ledge to x=4 -> now falling, lockMsUsed preserved at 600
    const offLedge = step(onLedge, 1, [cmd(onLedge, 'RIGHT', 0, 1)]);
    expect(offLedge.kind).toBe('live');
    if (offLedge.kind !== 'live') return;
    expect(offLedge.run.phase.kind).toBe('FALLING');
    expect(offLedge.run.lockMsUsed).toBe(600);

    // Move back left onto ledge -> grounded with 600ms used -> 50ms later locks
    const backOn = step(offLedge.run, 51, [cmd(offLedge.run, 'LEFT', 0, 2)]);
    expect(backOn.kind).toBe('live');
    if (backOn.kind === 'live') {
      expect(backOn.events.some((e) => e.type === 'LOCKED')).toBe(true);
    }
  });

  it('handles 4-row all-clear with Hook CW (+1250) and 160ms CLEAR_ANIMATION ignoring piece actions', () => {
    const base = createRun({ runId: 'r1', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    // Bottom 4 rows filled except Hook CW silhouette at x=0, y=16: (0,16),(1,16),(0,17),(0,18),(0,19)
    const board = fillRows([16, 17, 18, 19]);
    board[16 * BOARD_WIDTH + 0] = 0;
    board[16 * BOARD_WIDTH + 1] = 0;
    board[17 * BOARD_WIDTH + 0] = 0;
    board[18 * BOARD_WIDTH + 0] = 0;
    board[19 * BOARD_WIDTH + 0] = 0;

    const ready: Run = {
      ...base,
      board,
      active: { id: 6, token: 5, rotation: 1, x: 0, y: 16 },
      phase: { kind: 'LOCK_DELAY' },
    };

    const cleared = step(ready, 0, [cmd(ready, 'HARD_DROP', 0, 1)]);
    expect(cleared.kind).toBe('live');
    if (cleared.kind !== 'live') return;
    expect(cleared.run.score).toBe(1250);
    expect(cleared.run.lines).toBe(4);
    expect(cleared.run.combo).toBe(1);
    expect(cleared.run.phase.kind).toBe('CLEAR_ANIMATION');
    if (cleared.run.phase.kind !== 'CLEAR_ANIMATION') return;
    expect(cleared.run.phase.remainingMs).toBe(160);
    expect(cleared.run.phase.fullRows).toEqual([16, 17, 18, 19]);

    // Mid-animation at 70ms: piece actions are discarded; remainingMs becomes 90
    const mid = step(cleared.run, 70, [cmd(cleared.run, 'LEFT', 10, 2)]);
    expect(mid.kind).toBe('live');
    if (mid.kind !== 'live') return;
    expect(mid.run.phase.kind).toBe('CLEAR_ANIMATION');
    if (mid.run.phase.kind === 'CLEAR_ANIMATION') {
      expect(mid.run.phase.remainingMs).toBe(90);
    }

    // Remaining 90ms finishes animation without re-scoring or re-drawing
    const after = step(mid.run, 90, []);
    expect(after.kind).toBe('live');
    if (after.kind === 'live') {
      expect(after.run.phase.kind).toBe('FALLING');
      expect(after.run.score).toBe(1250);
      expect(after.run.lines).toBe(4);
      assertRunInvariants(after.run);
    }
  });

  it('ends with HIDDEN_OCCUPIED when locked cells remain in rows 0-1, or SPAWN_BLOCKED on collision', () => {
    const base = createRun({ runId: 'r1', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    const hiddenSetup: Run = {
      ...base,
      active: { id: 2, token: 1, rotation: 0, x: 3, y: 1 },
      board: fillRows([2], [8]),
      phase: { kind: 'LOCK_DELAY' },
    };
    const hiddenEnd = step(hiddenSetup, 1, [cmd(hiddenSetup, 'HARD_DROP', 0, 1)]);
    expect(hiddenEnd.kind).toBe('ended');
    if (hiddenEnd.kind === 'ended') {
      expect(hiddenEnd.result.reason).toBe('HIDDEN_OCCUPIED');
    }

    const spawnBlockBoard = new Uint8Array(BOARD_SIZE);
    spawnBlockBoard[2 * BOARD_WIDTH + 2] = 1;
    const spawnSetup: Run = {
      ...base,
      board: spawnBlockBoard,
      active: { id: 1, token: 1, rotation: 0, x: 0, y: 19 },
      phase: { kind: 'LOCK_DELAY' },
    };
    const spawnEnd = step(spawnSetup, 1, [cmd(spawnSetup, 'HARD_DROP', 0, 1)]);
    expect(spawnEnd.kind).toBe('ended');
    if (spawnEnd.kind === 'ended') {
      expect(spawnEnd.result.reason).toBe('SPAWN_BLOCKED');
    }
  });
});
