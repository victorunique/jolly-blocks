import { describe, expect, it } from 'vitest';
import { createRun } from '../../../src/game/engine.ts';
import { BOARD_SIZE, CLEAR_ANIMATION_MS, MAX_LOCK_RESETS } from '../../../src/game/rules.ts';
import {
  sanitisePreferences,
  validateRun,
  validateSessionRecord,
} from '../../../src/storage/codec.ts';
import { DEFAULT_PREFERENCES, type SessionRecord } from '../../../src/storage/types.ts';

describe('storage codec validation and corruption isolation (AC17)', () => {
  it('accepts valid session records and rejects every malformed field', () => {
    const run = createRun({ runId: 'r1', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    const record: SessionRecord = {
      schemaVersion: 1,
      rulesVersion: 1,
      revision: 1,
      epoch: 1,
      savedAt: '2026-12-18T12:00:00.000Z',
      run,
    };
    expect(validateRun(run)).toBe(true);
    expect(validateSessionRecord(record)).toEqual({ kind: 'valid', record });

    // Incompatible versions
    expect(validateSessionRecord({ ...record, rulesVersion: 2 })).toEqual({ kind: 'incompatible' });
    expect(validateSessionRecord({ ...record, schemaVersion: 2 })).toEqual({ kind: 'incompatible' });

    // Corrupt wrapper fields
    expect(validateSessionRecord(null)).toEqual({ kind: 'corrupt' });
    expect(validateSessionRecord({ ...record, revision: -1 })).toEqual({ kind: 'corrupt' });
    expect(validateSessionRecord({ ...record, epoch: 1.5 })).toEqual({ kind: 'corrupt' });
    expect(validateSessionRecord({ ...record, savedAt: 123 })).toEqual({ kind: 'corrupt' });

    // Corrupt run meta/queue/counters/active/phase
    const badBoardCell = new Uint8Array(BOARD_SIZE);
    badBoardCell[0] = 9;
    const badRuns: unknown[] = [
      null,
      { ...run, runId: '' },
      { ...run, rulesVersion: 2 },
      { ...run, difficulty: 'Insane' },
      { ...run, nickname: 42 },
      { ...run, board: new Uint8Array(10) },
      { ...run, board: badBoardCell },
      { ...run, next: [1] },
      { ...run, next: [0, 2] },
      { ...run, next: [1, 9] },
      { ...run, bag: [1, 1] },
      { ...run, bag: [1, 2, 3, 4, 5, 6, 7, 8, 1] },
      { ...run, bag: [0] },
      { ...run, rngState: 0 },
      { ...run, hold: 9 },
      { ...run, holdUsed: 'yes' },
      { ...run, score: -1 },
      { ...run, lines: -1 },
      { ...run, combo: -1 },
      { ...run, gravityMsUsed: -1 },
      { ...run, lockMsUsed: -1 },
      { ...run, lockResets: MAX_LOCK_RESETS + 1 },
      { ...run, activeElapsedMs: -1 },
      { ...run, active: { ...run.active, id: 0 } },
      { ...run, active: { ...run.active, rotation: 4 } },
      { ...run, active: { ...run.active, token: -1 } },
      { ...run, active: { ...run.active, x: 1.5 } },
      { ...run, active: { ...run.active, y: 1.5 } },
      { ...run, active: { ...run.active, x: -1 } },
      { ...run, phase: { kind: 'LOCK_DELAY' } },
      { ...run, active: { ...run.active, y: 19 }, phase: { kind: 'FALLING' } },
      {
        ...run,
        phase: {
          kind: 'CLEAR_ANIMATION',
          remainingMs: CLEAR_ANIMATION_MS + 1,
          beforeClear: new Uint8Array(BOARD_SIZE),
          fullRows: [19],
        },
      },
      {
        ...run,
        phase: {
          kind: 'CLEAR_ANIMATION',
          remainingMs: 50,
          beforeClear: new Uint8Array(10),
          fullRows: [19],
        },
      },
      {
        ...run,
        phase: {
          kind: 'CLEAR_ANIMATION',
          remainingMs: 50,
          beforeClear: new Uint8Array(BOARD_SIZE),
          fullRows: [],
        },
      },
      {
        ...run,
        phase: {
          kind: 'CLEAR_ANIMATION',
          remainingMs: 50,
          beforeClear: new Uint8Array(BOARD_SIZE),
          fullRows: [20],
        },
      },
    ];
    for (const bad of badRuns) {
      expect(validateRun(bad)).toBe(false);
    }

    // Valid grounded LOCK_DELAY & valid non-null hold
    const groundedValid = { ...run, hold: 3 as const, active: { ...run.active, y: 19 }, phase: { kind: 'LOCK_DELAY' as const } };
    expect(validateRun(groundedValid)).toBe(true);
  });

  it('sanitises missing, NaN, and out-of-range preferences safely', () => {
    expect(sanitisePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(
      sanitisePreferences({
        nickname: '   ',
        difficulty: 'Invalid',
        musicVolume: Number.NaN,
        sfxVolume: -10,
        musicEnabled: false,
        sfxEnabled: false,
        ghostEnabled: false,
        gesturesEnabled: false,
        reducedMotion: true,
        tutorialSeen: true,
      }),
    ).toEqual({
      nickname: 'Player',
      difficulty: 'Normal',
      musicEnabled: false,
      musicVolume: 35,
      sfxEnabled: false,
      sfxVolume: 0,
      ghostEnabled: false,
      gesturesEnabled: false,
      reducedMotion: true,
      tutorialSeen: true,
    });
    expect(sanitisePreferences({ nickname: 'Sam', difficulty: 'Expert', musicVolume: 120.4 }).musicVolume).toBe(100);
  });
});
