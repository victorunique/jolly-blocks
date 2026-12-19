import { describe, expect, it } from 'vitest';
import { createRun, step } from '../../../src/game/engine.ts';
import { assertRunInvariants } from '../../../src/game/invariants.ts';
import { BOARD_SIZE, BOARD_WIDTH } from '../../../src/game/rules.ts';
import type { Action, GameCommand, Run } from '../../../src/game/model.ts';

function cmd(run: Run, action: Action, atMs: number, seq: number): GameCommand {
  return { runId: run.runId, pieceToken: run.active.token, atMs, seq, action };
}

describe('engine edge cases, command ordering, and invariants', () => {
  it('merges same-millisecond gravity and SOFT_STEP so piece moves once and awards +1', () => {
    const run = createRun({ runId: 'r1', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    // Normal gravity is 850ms. Advance 849ms, then 1ms with SOFT_STEP at t=1
    const pre = step(run, 849, []);
    expect(pre.kind).toBe('live');
    if (pre.kind !== 'live') return;
    expect(pre.run.active.y).toBe(2);

    const merged = step(pre.run, 1, [cmd(pre.run, 'SOFT_STEP', 1, 1)]);
    expect(merged.kind).toBe('live');
    if (merged.kind !== 'live') return;
    expect(merged.run.active.y).toBe(3);
    expect(merged.run.score).toBe(1);
    expect(merged.run.gravityMsUsed).toBe(0);
  });

  it('ignores commands with wrong runId or stale pieceToken', () => {
    const run = createRun({ runId: 'r1', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    const res = step(run, 1, [
      { runId: 'other', pieceToken: 1, atMs: 0, seq: 1, action: 'LEFT' },
      { runId: 'r1', pieceToken: 99, atMs: 0, seq: 2, action: 'RIGHT' },
    ]);
    expect(res.kind).toBe('live');
    if (res.kind === 'live') {
      expect(res.run.active.x).toBe(3);
    }
  });

  it('supports ROTATE_CCW, ROTATE_CW, and hold spawn collision ending run', () => {
    const run = createRun({ runId: 'r1', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    const rot = step(run, 0, [
      cmd(run, 'ROTATE_CW', 0, 1),
      cmd(run, 'ROTATE_CCW', 0, 2),
    ]);
    expect(rot.kind).toBe('live');
    if (rot.kind === 'live') {
      expect(rot.run.active.rotation).toBe(0);
    }

    // Occupy (2, 2) where Hook (width 4, spawn x=2, y=2) will spawn on Hold
    const blockedBoard = new Uint8Array(BOARD_SIZE);
    blockedBoard[2 * BOARD_WIDTH + 2] = 1;
    const holdFail: Run = { ...run, board: blockedBoard };
    const ended = step(holdFail, 0, [cmd(holdFail, 'HOLD', 0, 1)]);
    expect(ended.kind).toBe('ended');
    if (ended.kind === 'ended') {
      expect(ended.result.reason).toBe('SPAWN_BLOCKED');
    }
  });

  it('rejects broken invariants with descriptive errors', () => {
    const run = createRun({ runId: 'r1', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    expect(() => {
      assertRunInvariants({ ...run, board: new Uint8Array(10) });
    }).toThrow('Invalid board length');

    const badCell = new Uint8Array(BOARD_SIZE);
    badCell[0] = 9;
    expect(() => {
      assertRunInvariants({ ...run, board: badCell });
    }).toThrow('Invalid board cell value');

    expect(() => {
      assertRunInvariants({ ...run, rngState: 0 });
    }).toThrow('Invalid rngState');

    expect(() => {
      assertRunInvariants({ ...run, bag: [1, 1] });
    }).toThrow('Duplicate piece IDs');

    expect(() => {
      assertRunInvariants({ ...run, phase: { kind: 'LOCK_DELAY' } });
    }).toThrow('LOCK_DELAY requires active piece to be grounded');

    const fullRowBoard = new Uint8Array(BOARD_SIZE);
    for (let x = 0; x < BOARD_WIDTH; x++) {
      fullRowBoard[19 * BOARD_WIDTH + x] = 1;
    }
    expect(() => {
      assertRunInvariants({ ...run, board: fullRowBoard });
    }).toThrow('Stable board must not contain full rows');
  });
});
