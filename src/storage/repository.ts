import type { Difficulty, Final, Run } from '../game/model.ts';
import { RULES_VERSION } from '../game/rules.ts';
import { sanitisePreferences, validateSessionRecord } from './codec.ts';
import {
  INDEX_BY_PARTITION,
  STORE_META,
  STORE_SCORES,
  STORE_SESSIONS,
  STORE_SETTINGS,
  openJollyDb,
  reqToPromise,
  txToPromise,
} from './database.ts';
import { MemoryRepository } from './memory.ts';
import { compareScoreRecords, createScoreRecord, mergeScorePartition } from './ranking.ts';
import {
  DEFAULT_PREFERENCES,
  SCHEMA_VERSION,
  type AcquireResult,
  type Failure,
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

const KEY_PREFERENCES = 'preferences';
const KEY_ACTIVE = 'active';
const KEY_WRITER = 'writer';
const CHANNEL_NAME = 'jolly-blocks-ownership';

const EMPTY_WRITER: Writer = { ownerId: null, epoch: 0, revision: 0, activeRunId: null };

export interface OwnershipMessage {
  readonly type: 'TAKEOVER' | 'RESET';
  readonly ownerId: string;
  readonly epoch: number;
}

function classifyIdbError(err: unknown): Failure {
  if (err instanceof DOMException) {
    if (err.name === 'QuotaExceededError') return 'QUOTA';
    if (err.name === 'VersionError') return 'INCOMPATIBLE';
    if (err.name === 'AbortError') return 'ABORTED';
  }
  return 'UNAVAILABLE';
}

function makeSession(guard: Guard, revision: number, run: Run): SessionRecord {
  return {
    schemaVersion: SCHEMA_VERSION,
    rulesVersion: RULES_VERSION,
    revision,
    epoch: guard.epoch,
    savedAt: new Date().toISOString(),
    run,
  };
}

function checkWriterGuard(writer: Writer, guard: Guard): boolean {
  return writer.ownerId === guard.ownerId && writer.epoch === guard.epoch;
}

function checkAcquireDenial(
  current: Writer,
  expected: Writer,
  ownerId: string,
  takeover: boolean,
): Failure | null {
  if (current.ownerId !== expected.ownerId || current.epoch !== expected.epoch) return 'CONFLICT';
  if (current.ownerId !== null && current.ownerId !== ownerId && !takeover) return 'STALE_WRITER';
  return null;
}

export class IdbRunRepository implements RunRepository {
  public readonly mode = 'idb' as const;
  public readonly ownerId: string;
  private readonly db: IDBDatabase;
  private readonly channel: BroadcastChannel | null;
  private queue: Promise<unknown> = Promise.resolve();

  public constructor(
    db: IDBDatabase,
    ownerId: string,
    onRemoteOwnershipChange?: (msg: OwnershipMessage) => void,
  ) {
    this.db = db;
    this.ownerId = ownerId;
    this.channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
    if (this.channel && onRemoteOwnershipChange) {
      this.channel.onmessage = (event: MessageEvent<OwnershipMessage>) => {
        if (event.data.ownerId !== this.ownerId) {
          onRemoteOwnershipChange(event.data);
        }
      };
    }
  }

  public readSnapshot(): Promise<Outcome<StorageSnapshot>> {
    return this.enqueue(async () => {
      const tx = this.db.transaction([STORE_META, STORE_SESSIONS, STORE_SETTINGS], 'readonly');
      const [rawWriter, rawSession, rawPrefs] = await Promise.all([
        reqToPromise<Writer | undefined>(tx.objectStore(STORE_META).get(KEY_WRITER)),
        reqToPromise<unknown>(tx.objectStore(STORE_SESSIONS).get(KEY_ACTIVE)),
        reqToPromise<unknown>(tx.objectStore(STORE_SETTINGS).get(KEY_PREFERENCES)),
      ]);
      await txToPromise(tx);
      const parsed = rawSession === undefined ? null : validateSessionRecord(rawSession);
      return {
        ok: true as const,
        value: {
          writer: rawWriter ?? EMPTY_WRITER,
          saved: parsed?.kind === 'valid' ? parsed.record : null,
          corruptSaved: parsed?.kind === 'corrupt',
          incompatibleSaved: parsed?.kind === 'incompatible',
          preferences: sanitisePreferences(rawPrefs),
          mode: 'idb' as const,
        },
      };
    });
  }

  public acquire(expected: Writer, takeover: boolean): Promise<Outcome<AcquireResult>> {
    return this.enqueue(() => this.runAcquireTx(expected, takeover));
  }

  private async runAcquireTx(expected: Writer, takeover: boolean): Promise<Outcome<AcquireResult>> {
    const tx = this.db.transaction([STORE_META, STORE_SESSIONS], 'readwrite');
    const meta = tx.objectStore(STORE_META);
    const current = (await reqToPromise<Writer | undefined>(meta.get(KEY_WRITER))) ?? EMPTY_WRITER;
    const denial = checkAcquireDenial(current, expected, this.ownerId, takeover);
    if (denial) {
      tx.abort();
      return { ok: false, code: denial };
    }
    return this.commitAcquire(tx, meta, current, takeover);
  }

  private async commitAcquire(
    tx: IDBTransaction,
    meta: IDBObjectStore,
    current: Writer,
    takeover: boolean,
  ): Promise<Outcome<AcquireResult>> {
    const nextEpoch = current.epoch + 1;
    const nextRev = current.revision + 1;
    const sessions = tx.objectStore(STORE_SESSIONS);
    const rawSession = await reqToPromise<unknown>(sessions.get(KEY_ACTIVE));
    const parsed = rawSession === undefined ? null : validateSessionRecord(rawSession);
    const saved = parsed?.kind === 'valid' ? { ...parsed.record, epoch: nextEpoch, revision: nextRev } : null;
    if (saved) sessions.put(saved, KEY_ACTIVE);
    meta.put({ ownerId: this.ownerId, epoch: nextEpoch, revision: nextRev, activeRunId: saved?.run.runId ?? null }, KEY_WRITER);
    await txToPromise(tx);
    if (takeover) this.broadcast({ type: 'TAKEOVER', ownerId: this.ownerId, epoch: nextEpoch });
    return {
      ok: true,
      value: {
        guard: { ownerId: this.ownerId, epoch: nextEpoch, revision: nextRev },
        saved,
        corruptSaved: parsed?.kind === 'corrupt',
        incompatibleSaved: parsed?.kind === 'incompatible',
      },
    };
  }

  public begin(guard: Guard, replaceRunId: string | null, run: Run): Promise<Outcome<Guard>> {
    return this.enqueue(async () => {
      const tx = this.db.transaction([STORE_META, STORE_SESSIONS], 'readwrite');
      const meta = tx.objectStore(STORE_META);
      const sessions = tx.objectStore(STORE_SESSIONS);
      const writer = (await reqToPromise<Writer | undefined>(meta.get(KEY_WRITER))) ?? EMPTY_WRITER;
      if (!checkWriterGuard(writer, guard)) {
        tx.abort();
        return { ok: false as const, code: 'STALE_WRITER' as const };
      }
      if (writer.activeRunId !== replaceRunId) {
        tx.abort();
        return { ok: false as const, code: 'CONFLICT' as const };
      }
      const nextRev = writer.revision + 1;
      sessions.put(makeSession(guard, nextRev, run), KEY_ACTIVE);
      meta.put({ ...writer, revision: nextRev, activeRunId: run.runId }, KEY_WRITER);
      await txToPromise(tx);
      return { ok: true as const, value: { ...guard, revision: nextRev } };
    });
  }

  public checkpoint(guard: Guard, run: Run): Promise<Outcome<Guard>> {
    return this.enqueue(async () => {
      const tx = this.db.transaction([STORE_META, STORE_SESSIONS], 'readwrite');
      const meta = tx.objectStore(STORE_META);
      const writer = (await reqToPromise<Writer | undefined>(meta.get(KEY_WRITER))) ?? EMPTY_WRITER;
      if (!checkWriterGuard(writer, guard)) {
        tx.abort();
        return { ok: false as const, code: 'STALE_WRITER' as const };
      }
      if (writer.activeRunId !== run.runId) {
        tx.abort();
        return { ok: false as const, code: 'STALE_RUN' as const };
      }
      const nextRev = writer.revision + 1;
      tx.objectStore(STORE_SESSIONS).put(makeSession(guard, nextRev, run), KEY_ACTIVE);
      meta.put({ ...writer, revision: nextRev }, KEY_WRITER);
      await txToPromise(tx);
      return { ok: true as const, value: { ...guard, revision: nextRev } };
    });
  }

  public finalise(guard: Guard, result: Final, completedAt: string): Promise<Outcome<FinaliseResult>> {
    return this.enqueue(() => this.runFinaliseTx(guard, result, completedAt));
  }

  private async runFinaliseTx(
    guard: Guard,
    result: Final,
    completedAt: string,
  ): Promise<Outcome<FinaliseResult>> {
    const tx = this.db.transaction([STORE_META, STORE_SESSIONS, STORE_SCORES], 'readwrite');
    const meta = tx.objectStore(STORE_META);
    const writer = (await reqToPromise<Writer | undefined>(meta.get(KEY_WRITER))) ?? EMPTY_WRITER;
    if (!checkWriterGuard(writer, guard)) { tx.abort(); return { ok: false, code: 'STALE_WRITER' }; }
    if (writer.activeRunId !== result.runId) { tx.abort(); return { ok: false, code: 'STALE_RUN' }; }
    const scores = tx.objectStore(STORE_SCORES);
    const existing = await reqToPromise<ScoreRecord[]>(
      scores.index(INDEX_BY_PARTITION).getAll([result.rulesVersion, result.difficulty]),
    );
    const merged = mergeScorePartition(existing, createScoreRecord(result, completedAt));
    if (merged.updatedRecord) scores.put(merged.updatedRecord);
    for (const removedKey of merged.removedKeys) scores.delete([result.rulesVersion, result.difficulty, removedKey]);
    tx.objectStore(STORE_SESSIONS).delete(KEY_ACTIVE);
    const nextRev = writer.revision + 1;
    meta.put({ ...writer, revision: nextRev, activeRunId: null }, KEY_WRITER);
    await txToPromise(tx);
    return {
      ok: true,
      value: { guard: { ...guard, revision: nextRev }, retained: merged.retained, newBest: merged.newBest, rank: merged.rank },
    };
  }

  public discard(guard: Guard, runId: string): Promise<Outcome<Guard>> {
    return this.enqueue(async () => {
      const tx = this.db.transaction([STORE_META, STORE_SESSIONS], 'readwrite');
      const meta = tx.objectStore(STORE_META);
      const writer = (await reqToPromise<Writer | undefined>(meta.get(KEY_WRITER))) ?? EMPTY_WRITER;
      if (!checkWriterGuard(writer, guard)) {
        tx.abort();
        return { ok: false as const, code: 'STALE_WRITER' as const };
      }
      if (writer.activeRunId !== runId) {
        tx.abort();
        return { ok: false as const, code: 'STALE_RUN' as const };
      }
      tx.objectStore(STORE_SESSIONS).delete(KEY_ACTIVE);
      const nextRev = writer.revision + 1;
      meta.put({ ...writer, revision: nextRev, activeRunId: null }, KEY_WRITER);
      await txToPromise(tx);
      return { ok: true as const, value: { ...guard, revision: nextRev } };
    });
  }

  public listBest(version: number, difficulty: Difficulty): Promise<Outcome<readonly ScoreRecord[]>> {
    return this.enqueue(async () => {
      const tx = this.db.transaction([STORE_SCORES], 'readonly');
      const records = await reqToPromise<ScoreRecord[]>(
        tx.objectStore(STORE_SCORES).index(INDEX_BY_PARTITION).getAll([version, difficulty]),
      );
      await txToPromise(tx);
      return { ok: true as const, value: [...records].sort(compareScoreRecords) };
    });
  }

  public savePreferences(guard: Guard, preferences: Preferences): Promise<Outcome<Guard>> {
    return this.enqueue(async () => {
      const tx = this.db.transaction([STORE_META, STORE_SETTINGS], 'readwrite');
      const meta = tx.objectStore(STORE_META);
      const writer = (await reqToPromise<Writer | undefined>(meta.get(KEY_WRITER))) ?? EMPTY_WRITER;
      if (!checkWriterGuard(writer, guard)) {
        tx.abort();
        return { ok: false as const, code: 'STALE_WRITER' as const };
      }
      const nextRev = writer.revision + 1;
      tx.objectStore(STORE_SETTINGS).put(preferences, KEY_PREFERENCES);
      meta.put({ ...writer, revision: nextRev }, KEY_WRITER);
      await txToPromise(tx);
      return { ok: true as const, value: { ...guard, revision: nextRev } };
    });
  }

  public reset(guard: Guard): Promise<Outcome<Writer>> {
    return this.enqueue(async () => {
      const tx = this.db.transaction([STORE_META, STORE_SESSIONS, STORE_SETTINGS, STORE_SCORES], 'readwrite');
      const meta = tx.objectStore(STORE_META);
      const writer = (await reqToPromise<Writer | undefined>(meta.get(KEY_WRITER))) ?? EMPTY_WRITER;
      if (!checkWriterGuard(writer, guard)) {
        tx.abort();
        return { ok: false as const, code: 'STALE_WRITER' as const };
      }
      tx.objectStore(STORE_SESSIONS).clear();
      tx.objectStore(STORE_SCORES).clear();
      tx.objectStore(STORE_SETTINGS).put(DEFAULT_PREFERENCES, KEY_PREFERENCES);
      const nextWriter: Writer = { ownerId: this.ownerId, epoch: writer.epoch + 1, revision: 1, activeRunId: null };
      meta.put(nextWriter, KEY_WRITER);
      await txToPromise(tx);
      this.broadcast({ type: 'RESET', ownerId: this.ownerId, epoch: nextWriter.epoch });
      return { ok: true as const, value: nextWriter };
    });
  }

  public async releaseOwnership(guard: Guard): Promise<void> {
    await this.enqueue(async () => {
      const tx = this.db.transaction([STORE_META], 'readwrite');
      const meta = tx.objectStore(STORE_META);
      const writer = (await reqToPromise<Writer | undefined>(meta.get(KEY_WRITER))) ?? EMPTY_WRITER;
      if (checkWriterGuard(writer, guard)) {
        meta.put({ ...writer, ownerId: null }, KEY_WRITER);
      }
      await txToPromise(tx);
      return { ok: true as const, value: undefined };
    });
  }

  public dispose(): void {
    this.channel?.close();
    this.db.close();
  }

  private broadcast(msg: OwnershipMessage): void {
    try {
      this.channel?.postMessage(msg);
    } catch {
      // BroadcastChannel is an optimisation; transactions remain authoritative.
    }
  }

  private enqueue<T>(op: () => Promise<Outcome<T>>): Promise<Outcome<T>> {
    const next = this.queue.then(
      async () => {
        try {
          return await op();
        } catch (err) {
          return { ok: false as const, code: classifyIdbError(err) };
        }
      },
      () => Promise.resolve({ ok: false as const, code: 'ABORTED' as const }),
    );
    this.queue = next;
    return next;
  }
}

export async function createRunRepository(
  ownerId: string,
  onRemoteOwnershipChange?: (msg: OwnershipMessage) => void,
  idbFactory?: IDBFactory,
): Promise<{ readonly repo: RunRepository; readonly incompatibleDb: boolean }> {
  const factory = idbFactory ?? (typeof indexedDB !== 'undefined' ? indexedDB : undefined);
  if (!factory) {
    return { repo: new MemoryRepository(ownerId), incompatibleDb: false };
  }
  try {
    const db = await openJollyDb(factory);
    return { repo: new IdbRunRepository(db, ownerId, onRemoteOwnershipChange), incompatibleDb: false };
  } catch (err) {
    const incompatibleDb = err instanceof DOMException && err.name === 'VersionError';
    return { repo: new MemoryRepository(ownerId), incompatibleDb };
  }
}
