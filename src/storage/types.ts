import type { Difficulty, Final, Run } from '../game/model.ts';

export const DB_NAME = 'jolly-blocks';
export const SCHEMA_VERSION = 1 as const;
export const MAX_SCORES_PER_PARTITION = 100;
export const DISPLAY_SCORES_LIMIT = 20;

export interface Preferences {
  readonly nickname: string;
  readonly difficulty: Difficulty;
  readonly musicEnabled: boolean;
  readonly musicVolume: number;
  readonly sfxEnabled: boolean;
  readonly sfxVolume: number;
  readonly ghostEnabled: boolean;
  readonly gesturesEnabled: boolean;
  readonly reducedMotion: boolean;
  readonly tutorialSeen: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  nickname: 'Player',
  difficulty: 'Normal',
  musicEnabled: true,
  musicVolume: 35,
  sfxEnabled: true,
  sfxVolume: 45,
  ghostEnabled: true,
  gesturesEnabled: true,
  reducedMotion: false,
  tutorialSeen: false,
};

export type Writer = Readonly<{
  ownerId: string | null;
  epoch: number;
  revision: number;
  activeRunId: string | null;
}>;

export type SessionRecord = Readonly<{
  schemaVersion: 1;
  rulesVersion: 1;
  revision: number;
  epoch: number;
  savedAt: string;
  run: Run;
}>;

export type ScoreRecord = Readonly<{
  rulesVersion: number;
  difficulty: Difficulty;
  nicknameKey: string;
  nickname: string;
  runId: string;
  score: number;
  lines: number;
  level: number;
  durationMs: number;
  completedAt: string;
}>;

export type Failure =
  | 'UNAVAILABLE'
  | 'QUOTA'
  | 'STALE_WRITER'
  | 'STALE_RUN'
  | 'CONFLICT'
  | 'CORRUPT'
  | 'INCOMPATIBLE'
  | 'ABORTED';

export type Outcome<T> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; code: Failure }>;

export type Guard = Readonly<{
  ownerId: string;
  epoch: number;
  revision: number;
}>;

export interface FinaliseResult {
  readonly guard: Guard;
  readonly retained: boolean;
  readonly newBest: boolean;
  readonly rank: number | null;
}

export interface AcquireResult {
  readonly guard: Guard;
  readonly saved: SessionRecord | null;
  readonly corruptSaved: boolean;
  readonly incompatibleSaved: boolean;
}

export interface StorageSnapshot {
  readonly writer: Writer;
  readonly saved: SessionRecord | null;
  readonly corruptSaved: boolean;
  readonly incompatibleSaved: boolean;
  readonly preferences: Preferences;
  readonly mode: 'idb' | 'memory';
}

export interface RunRepository {
  readonly mode: 'idb' | 'memory';
  readonly ownerId: string;
  readSnapshot(): Promise<Outcome<StorageSnapshot>>;
  acquire(expected: Writer, takeover: boolean): Promise<Outcome<AcquireResult>>;
  begin(guard: Guard, replaceRunId: string | null, run: Run): Promise<Outcome<Guard>>;
  checkpoint(guard: Guard, run: Run): Promise<Outcome<Guard>>;
  finalise(guard: Guard, result: Final, completedAt: string): Promise<Outcome<FinaliseResult>>;
  discard(guard: Guard, runId: string): Promise<Outcome<Guard>>;
  listBest(version: number, difficulty: Difficulty): Promise<Outcome<readonly ScoreRecord[]>>;
  savePreferences(guard: Guard, preferences: Preferences): Promise<Outcome<Guard>>;
  reset(guard: Guard): Promise<Outcome<Writer>>;
  releaseOwnership(guard: Guard): Promise<void>;
  dispose(): void;
}
