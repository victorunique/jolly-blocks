import { DEFAULT_NICKNAME } from '../content/en-GB.ts';
import { computeLevel } from '../game/scoring.ts';
import type { Final } from '../game/model.ts';
import { MAX_SCORES_PER_PARTITION, type ScoreRecord } from './types.ts';

export type NicknameValidation =
  | Readonly<{ ok: true; nickname: string; nicknameKey: string }>
  | Readonly<{ ok: false; reason: 'too_long' | 'invalid_chars' }>;

// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F-\u009F]/u;

export function normaliseNickname(raw: string): NicknameValidation {
  const trimmed = raw.trim().normalize('NFC');
  if (trimmed.length === 0) {
    return { ok: true, nickname: DEFAULT_NICKNAME, nicknameKey: DEFAULT_NICKNAME.toLowerCase() };
  }
  if (CONTROL_CHAR_RE.test(trimmed)) {
    return { ok: false, reason: 'invalid_chars' };
  }
  const codePoints = Array.from(trimmed);
  if (codePoints.length > 20) {
    return { ok: false, reason: 'too_long' };
  }
  return { ok: true, nickname: trimmed, nicknameKey: trimmed.toLowerCase() };
}

function compareAscii(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function compareScoreRecords(a: ScoreRecord, b: ScoreRecord): number {
  if (a.score !== b.score) return b.score - a.score;
  if (a.lines !== b.lines) return b.lines - a.lines;
  const timeCmp = compareAscii(a.completedAt, b.completedAt);
  if (timeCmp !== 0) return timeCmp;
  return compareAscii(a.runId, b.runId);
}

export function createScoreRecord(result: Final, completedAt: string): ScoreRecord {
  const norm = normaliseNickname(result.nickname);
  const nickname = norm.ok ? norm.nickname : DEFAULT_NICKNAME;
  const nicknameKey = norm.ok ? norm.nicknameKey : DEFAULT_NICKNAME.toLowerCase();
  return {
    rulesVersion: result.rulesVersion,
    difficulty: result.difficulty,
    nicknameKey,
    nickname,
    runId: result.runId,
    score: result.score,
    lines: result.lines,
    level: computeLevel(result.lines),
    durationMs: result.activeElapsedMs,
    completedAt,
  };
}

export interface PartitionMergeResult {
  readonly kept: readonly ScoreRecord[];
  readonly removedKeys: readonly string[];
  readonly retained: boolean;
  readonly newBest: boolean;
  readonly rank: number | null;
  readonly updatedRecord: ScoreRecord | null;
}

function shouldReplaceScore(prior: ScoreRecord | null, candidate: ScoreRecord): boolean {
  if (prior === null) return true;
  if (candidate.score > prior.score) return true;
  return candidate.score === prior.score && candidate.lines > prior.lines;
}

export function mergeScorePartition(
  existing: readonly ScoreRecord[],
  candidate: ScoreRecord,
): PartitionMergeResult {
  const prior = existing.find((r) => r.nicknameKey === candidate.nicknameKey) ?? null;
  const replace = shouldReplaceScore(prior, candidate);
  const combined = replace
    ? [...existing.filter((r) => r.nicknameKey !== candidate.nicknameKey), candidate]
    : [...existing];
  combined.sort(compareScoreRecords);
  const kept = combined.slice(0, MAX_SCORES_PER_PARTITION);
  const removedKeys = combined.slice(MAX_SCORES_PER_PARTITION).map((r) => r.nicknameKey);
  const rankIndex = kept.findIndex((r) => r.nicknameKey === candidate.nicknameKey);
  const retained = replace && rankIndex !== -1;
  const newBest = retained && (prior === null || candidate.score > prior.score);
  return {
    kept,
    removedKeys,
    retained,
    newBest,
    rank: rankIndex !== -1 ? rankIndex + 1 : null,
    updatedRecord: retained ? candidate : null,
  };
}
