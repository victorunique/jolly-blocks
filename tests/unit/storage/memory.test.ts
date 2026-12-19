import { describe, expect, it } from 'vitest';
import { createRun } from '../../../src/game/engine.ts';
import { MemoryRepository } from '../../../src/storage/memory.ts';
import { DEFAULT_PREFERENCES } from '../../../src/storage/types.ts';
import { validateSessionRecord } from '../../../src/storage/codec.ts';
import { BOARD_SIZE } from '../../../src/game/rules.ts';

describe('MemoryRepository fallback and CLEAR_ANIMATION codec validation (AC17, AC25)', () => {
  it('supports full session, leaderboard, preferences, discard, and reset in memory mode', async () => {
    const repo = new MemoryRepository('mem-tab');
    const snap = await repo.readSnapshot();
    expect(snap.ok && snap.value.mode === 'memory').toBe(true);

    const acq = await repo.acquire();
    expect(acq.ok).toBe(true);
    if (!acq.ok) return;
    let guard = acq.value.guard;

    const run = createRun({ runId: 'm1', nickname: 'Sam', difficulty: 'Hard', seed: 1 });
    const begun = await repo.begin(guard, null, run);
    expect(begun.ok).toBe(true);
    if (!begun.ok) return;
    guard = begun.value;

    // Conflict when replaceRunId does not match
    expect(await repo.begin(guard, null, run)).toEqual({ ok: false, code: 'CONFLICT' });

    const cp = await repo.checkpoint(guard, { ...run, score: 42 });
    expect(cp.ok).toBe(true);
    if (!cp.ok) return;
    guard = cp.value;

    const fin = await repo.finalise(
      guard,
      {
        runId: 'm1',
        rulesVersion: 1,
        nickname: 'Sam',
        difficulty: 'Hard',
        score: 420,
        lines: 4,
        activeElapsedMs: 12000,
        reason: 'SPAWN_BLOCKED',
      },
      '2026-12-18T12:00:00.000Z',
    );
    expect(fin.ok && fin.value.newBest && fin.value.retained).toBe(true);
    if (!fin.ok) return;
    guard = fin.value.guard;

    const list = await repo.listBest(1, 'Hard');
    expect(list.ok && list.value.length === 1).toBe(true);

    const run2 = createRun({ runId: 'm2', nickname: 'Sam', difficulty: 'Hard', seed: 2 });
    const b2 = await repo.begin(guard, null, run2);
    expect(b2.ok).toBe(true);
    if (!b2.ok) return;
    guard = b2.value;

    const disc = await repo.discard(guard, 'm2');
    expect(disc.ok).toBe(true);
    if (!disc.ok) return;
    guard = disc.value;

    const pref = await repo.savePreferences(guard, { ...DEFAULT_PREFERENCES, musicVolume: 80 });
    expect(pref.ok).toBe(true);
    if (!pref.ok) return;
    guard = pref.value;

    const reset = await repo.reset(guard);
    expect(reset.ok).toBe(true);
    if (reset.ok) {
      await repo.releaseOwnership({ ownerId: 'mem-tab', epoch: reset.value.epoch, revision: reset.value.revision });
    }
    repo.dispose();
  });

  it('validates CLEAR_ANIMATION session records strictly', () => {
    const run = createRun({ runId: 'c1', nickname: 'Player', difficulty: 'Normal', seed: 1 });
    const validClear = {
      schemaVersion: 1,
      rulesVersion: 1,
      revision: 1,
      epoch: 1,
      savedAt: '2026-12-18T12:00:00.000Z',
      run: {
        ...run,
        phase: {
          kind: 'CLEAR_ANIMATION' as const,
          remainingMs: 90,
          beforeClear: new Uint8Array(BOARD_SIZE),
          fullRows: [19],
        },
      },
    };
    expect(validateSessionRecord(validClear).kind).toBe('valid');
    expect(
      validateSessionRecord({
        ...validClear,
        run: { ...validClear.run, phase: { ...validClear.run.phase, remainingMs: 0 } },
      }).kind,
    ).toBe('corrupt');
  });
});
