import { describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createRun } from '../../../src/game/engine.ts';
import { createRunRepository } from '../../../src/storage/repository.ts';
import { DEFAULT_PREFERENCES } from '../../../src/storage/types.ts';
import type { Final } from '../../../src/game/model.ts';

describe('IdbRunRepository transactional ownership, finalise, and reset (AC16-18, AC25, AC31, AC33)', () => {
  it('enforces single-writer ownership, explicit takeover, atomic finalise, and stale run rejection', async () => {
    const idb = new IDBFactory();
    const tabA = (await createRunRepository('tab-A', undefined, idb)).repo;
    const tabB = (await createRunRepository('tab-B', undefined, idb)).repo;

    const snapA = await tabA.readSnapshot();
    expect(snapA.ok).toBe(true);
    if (!snapA.ok) return;

    const acqA = await tabA.acquire(snapA.value.writer, false);
    expect(acqA.ok).toBe(true);
    if (!acqA.ok) return;
    let guardA = acqA.value.guard;

    const run = createRun({ runId: 'run-1', nickname: 'Alex', difficulty: 'Easy', seed: 1 });
    const begun = await tabA.begin(guardA, null, run);
    expect(begun.ok).toBe(true);
    if (!begun.ok) return;
    guardA = begun.value;

    // Tab B cannot acquire without takeover while Tab A owns
    const snapB = await tabB.readSnapshot();
    expect(snapB.ok).toBe(true);
    if (!snapB.ok) return;
    const deniedB = await tabB.acquire(snapB.value.writer, false);
    expect(deniedB).toEqual({ ok: false, code: 'STALE_WRITER' });

    // Tab B explicitly takes over and receives latest saved game
    const acqB = await tabB.acquire(snapB.value.writer, true);
    expect(acqB.ok).toBe(true);
    if (!acqB.ok) return;
    expect(acqB.value.saved?.run.runId).toBe('run-1');
    let guardB = acqB.value.guard;

    // Tab A's stale checkpoint is rejected
    const staleWrite = await tabA.checkpoint(guardA, { ...run, score: 999 });
    expect(staleWrite).toEqual({ ok: false, code: 'STALE_WRITER' });

    // Tab B finalises run atomically
    const finalResult: Final = {
      runId: 'run-1',
      rulesVersion: 1,
      nickname: 'Alex',
      difficulty: 'Easy',
      score: 1240,
      lines: 6,
      activeElapsedMs: 30_000,
      reason: 'SPAWN_BLOCKED',
    };
    const fin = await tabB.finalise(guardB, finalResult, '2026-12-18T12:00:00.000Z');
    expect(fin.ok).toBe(true);
    if (!fin.ok) return;
    expect(fin.value.retained).toBe(true);
    expect(fin.value.newBest).toBe(true);
    guardB = fin.value.guard;

    // Duplicate finalise or late checkpoint for finished runId is rejected
    expect(await tabB.finalise(guardB, finalResult, '2026-12-18T12:00:00.000Z')).toEqual({
      ok: false,
      code: 'STALE_RUN',
    });
    expect(await tabB.checkpoint(guardB, run)).toEqual({ ok: false, code: 'STALE_RUN' });

    const scores = await tabB.listBest(1, 'Easy');
    expect(scores.ok).toBe(true);
    if (scores.ok) {
      expect(scores.value.length).toBe(1);
      expect(scores.value[0]?.score).toBe(1240);
    }

    // Reset clears scores/sessions/settings and bumps epoch so old tabs cannot write back
    const resetRes = await tabB.reset(guardB);
    expect(resetRes.ok).toBe(true);
    const afterReset = await tabB.listBest(1, 'Easy');
    expect(afterReset.ok && afterReset.value.length === 0).toBe(true);
    expect(await tabA.savePreferences(guardA, DEFAULT_PREFERENCES)).toEqual({
      ok: false,
      code: 'STALE_WRITER',
    });

    tabA.dispose();
    tabB.dispose();
  });
});
