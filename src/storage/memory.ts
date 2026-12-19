import type { Difficulty, Final, Run } from '../game/model.ts';
import { RULES_VERSION } from '../game/rules.ts';
import { createScoreRecord, mergeScorePartition } from './ranking.ts';
import {
  DEFAULT_PREFERENCES,
  SCHEMA_VERSION,
  type AcquireResult,
  type FinaliseResult,
  type Guard,
  type Outcome,
  type Preferences,
  type RunRepository,
  type ScoreRecord,
  type SessionRecord,
  type StorageSnapshot,
  type Writer,
} from './types.ts';

function cloneRun(run: Run): Run {
  const phase =
    run.phase.kind === 'CLEAR_ANIMATION'
      ? { ...run.phase, beforeClear: new Uint8Array(run.phase.beforeClear), fullRows: [...run.phase.fullRows] }
      : { ...run.phase };
  return {
    ...run,
    board: new Uint8Array(run.board),
    active: { ...run.active },
    next: [run.next[0], run.next[1]],
    bag: [...run.bag],
    phase,
  };
}

export class MemoryRepository implements RunRepository {
  public readonly mode = 'memory' as const;
  public readonly ownerId: string;
  private writer: Writer;
  private saved: SessionRecord | null = null;
  private preferences: Preferences = DEFAULT_PREFERENCES;
  private readonly scores = new Map<string, ScoreRecord[]>();

  public constructor(ownerId: string) {
    this.ownerId = ownerId;
    this.writer = { ownerId: null, epoch: 0, revision: 0, activeRunId: null };
  }

  public readSnapshot(): Promise<Outcome<StorageSnapshot>> {
    return Promise.resolve({
      ok: true,
      value: {
        writer: this.writer,
        saved: this.saved,
        corruptSaved: false,
        incompatibleSaved: false,
        preferences: this.preferences,
        mode: 'memory',
      },
    });
  }

  public acquire(): Promise<Outcome<AcquireResult>> {
    this.writer = {
      ownerId: this.ownerId,
      epoch: this.writer.epoch + 1,
      revision: this.writer.revision + 1,
      activeRunId: this.saved?.run.runId ?? null,
    };
    const guard: Guard = { ownerId: this.ownerId, epoch: this.writer.epoch, revision: this.writer.revision };
    return Promise.resolve({
      ok: true,
      value: { guard, saved: this.saved, corruptSaved: false, incompatibleSaved: false },
    });
  }

  public begin(guard: Guard, replaceRunId: string | null, run: Run): Promise<Outcome<Guard>> {
    if (!this.matchesGuard(guard)) return Promise.resolve({ ok: false, code: 'STALE_WRITER' });
    const currentId = this.saved?.run.runId ?? null;
    if (currentId !== replaceRunId) return Promise.resolve({ ok: false, code: 'CONFLICT' });
    const nextRevision = this.writer.revision + 1;
    this.writer = { ownerId: this.ownerId, epoch: this.writer.epoch, revision: nextRevision, activeRunId: run.runId };
    this.saved = {
      schemaVersion: SCHEMA_VERSION,
      rulesVersion: RULES_VERSION,
      revision: nextRevision,
      epoch: this.writer.epoch,
      savedAt: new Date().toISOString(),
      run: cloneRun(run),
    };
    return Promise.resolve({ ok: true, value: { ...guard, revision: nextRevision } });
  }

  public checkpoint(guard: Guard, run: Run): Promise<Outcome<Guard>> {
    if (!this.matchesGuard(guard)) return Promise.resolve({ ok: false, code: 'STALE_WRITER' });
    if (this.writer.activeRunId !== run.runId) return Promise.resolve({ ok: false, code: 'STALE_RUN' });
    const nextRevision = this.writer.revision + 1;
    this.writer = { ...this.writer, revision: nextRevision };
    this.saved = {
      schemaVersion: SCHEMA_VERSION,
      rulesVersion: RULES_VERSION,
      revision: nextRevision,
      epoch: this.writer.epoch,
      savedAt: new Date().toISOString(),
      run: cloneRun(run),
    };
    return Promise.resolve({ ok: true, value: { ...guard, revision: nextRevision } });
  }

  public finalise(guard: Guard, result: Final, completedAt: string): Promise<Outcome<FinaliseResult>> {
    if (!this.matchesGuard(guard)) return Promise.resolve({ ok: false, code: 'STALE_WRITER' });
    if (this.writer.activeRunId !== result.runId) return Promise.resolve({ ok: false, code: 'STALE_RUN' });
    const key = `${result.rulesVersion}:${result.difficulty}`;
    const existing = this.scores.get(key) ?? [];
    const merged = mergeScorePartition(existing, createScoreRecord(result, completedAt));
    this.scores.set(key, [...merged.kept]);
    this.saved = null;
    const nextRevision = this.writer.revision + 1;
    this.writer = { ...this.writer, revision: nextRevision, activeRunId: null };
    return Promise.resolve({
      ok: true,
      value: {
        guard: { ...guard, revision: nextRevision },
        retained: merged.retained,
        newBest: merged.newBest,
        rank: merged.rank,
      },
    });
  }

  public discard(guard: Guard, runId: string): Promise<Outcome<Guard>> {
    if (!this.matchesGuard(guard)) return Promise.resolve({ ok: false, code: 'STALE_WRITER' });
    if (this.writer.activeRunId !== runId) return Promise.resolve({ ok: false, code: 'STALE_RUN' });
    this.saved = null;
    const nextRevision = this.writer.revision + 1;
    this.writer = { ...this.writer, revision: nextRevision, activeRunId: null };
    return Promise.resolve({ ok: true, value: { ...guard, revision: nextRevision } });
  }

  public listBest(version: number, difficulty: Difficulty): Promise<Outcome<readonly ScoreRecord[]>> {
    return Promise.resolve({ ok: true, value: [...(this.scores.get(`${version}:${difficulty}`) ?? [])] });
  }

  public savePreferences(guard: Guard, preferences: Preferences): Promise<Outcome<Guard>> {
    if (!this.matchesGuard(guard)) return Promise.resolve({ ok: false, code: 'STALE_WRITER' });
    this.preferences = preferences;
    const nextRevision = this.writer.revision + 1;
    this.writer = { ...this.writer, revision: nextRevision };
    return Promise.resolve({ ok: true, value: { ...guard, revision: nextRevision } });
  }

  public reset(guard: Guard): Promise<Outcome<Writer>> {
    if (!this.matchesGuard(guard)) return Promise.resolve({ ok: false, code: 'STALE_WRITER' });
    this.saved = null;
    this.preferences = DEFAULT_PREFERENCES;
    this.scores.clear();
    this.writer = { ownerId: this.ownerId, epoch: this.writer.epoch + 1, revision: 1, activeRunId: null };
    return Promise.resolve({ ok: true, value: this.writer });
  }

  public releaseOwnership(guard: Guard): Promise<void> {
    if (this.matchesGuard(guard)) {
      this.writer = { ...this.writer, ownerId: null };
    }
    return Promise.resolve();
  }

  public dispose(): void {
    // No external handles to release in memory mode.
  }

  private matchesGuard(guard: Guard): boolean {
    return this.writer.ownerId === guard.ownerId && this.writer.epoch === guard.epoch;
  }
}
