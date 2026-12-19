import { describe, expect, it } from 'vitest';
import {
  addScoreSaturated,
  computeGravityMs,
  computeLevel,
  computeSoftDropMs,
  scoreLock,
} from '../../../src/game/scoring.ts';
import { DIFFICULTY_CONFIG } from '../../../src/game/rules.ts';

describe('scoring and difficulty progression (AC08, AC09, AC29)', () => {
  it('computes level from total lines (8 lines per level)', () => {
    expect(computeLevel(0)).toBe(1);
    expect(computeLevel(7)).toBe(1);
    expect(computeLevel(8)).toBe(2);
    expect(computeLevel(15)).toBe(2);
    expect(computeLevel(16)).toBe(3);
  });

  it('computes exact Level 2 gravity intervals and respects minMs floor', () => {
    expect(computeGravityMs('Easy', 1)).toBe(1200);
    expect(computeGravityMs('Normal', 1)).toBe(850);
    expect(computeGravityMs('Hard', 1)).toBe(570);
    expect(computeGravityMs('Expert', 1)).toBe(360);

    expect(computeGravityMs('Easy', 2)).toBe(1056);
    expect(computeGravityMs('Normal', 2)).toBe(748);
    expect(computeGravityMs('Hard', 2)).toBe(502);
    expect(computeGravityMs('Expert', 2)).toBe(317);

    expect(computeGravityMs('Easy', 50)).toBe(DIFFICULTY_CONFIG.Easy.minMs);
    expect(computeGravityMs('Normal', 50)).toBe(DIFFICULTY_CONFIG.Normal.minMs);
    expect(computeGravityMs('Hard', 50)).toBe(DIFFICULTY_CONFIG.Hard.minMs);
    expect(computeGravityMs('Expert', 50)).toBe(DIFFICULTY_CONFIG.Expert.minMs);
  });

  it('computes soft drop interval as min(45, gravityMs)', () => {
    expect(computeSoftDropMs('Normal', 1)).toBe(45);
    expect(computeSoftDropMs('Expert', 50)).toBe(45);
  });

  it('matches all PRD 5.3 and TDD 4.4 scoring vectors', () => {
    const nonEmptyBoard = new Uint8Array(180);
    nonEmptyBoard[179] = 1;
    const emptyBoard = new Uint8Array(180);

    // 7 lines, L=1, combo=0, clear 2 rows, non-all-clear => +300
    expect(scoreLock(1, 0, 2, nonEmptyBoard)).toEqual({
      points: 300,
      nextCombo: 1,
      allClear: false,
    });

    // L=2, combo=1, clear 2 rows, non-all-clear => 600 + 60 = 660 (+10 hard drop = 670)
    expect(scoreLock(2, 1, 2, nonEmptyBoard)).toEqual({
      points: 660,
      nextCombo: 2,
      allClear: false,
    });

    // L=2, combo=1, clear 1 row + all-clear => 200 + 60 + 500 = 760
    expect(scoreLock(2, 1, 1, emptyBoard)).toEqual({
      points: 760,
      nextCombo: 2,
      allClear: true,
    });

    // L=1, combo=0, 4-row all-clear => 1000 + 250 = 1250
    expect(scoreLock(1, 0, 4, emptyBoard)).toEqual({
      points: 1250,
      nextCombo: 1,
      allClear: true,
    });

    // No rows cleared resets combo to 0 and awards 0 even if board is empty
    expect(scoreLock(3, 4, 0, emptyBoard)).toEqual({
      points: 0,
      nextCombo: 0,
      allClear: false,
    });
  });

  it('saturates score at Number.MAX_SAFE_INTEGER without overflow', () => {
    expect(addScoreSaturated(Number.MAX_SAFE_INTEGER - 10, 50)).toBe(Number.MAX_SAFE_INTEGER);
    expect(addScoreSaturated(100, 0)).toBe(100);
  });
});
