import type { Difficulty, PieceId, Rotation, Run } from '../game/model.ts';
import { canPlace, isGrounded } from '../game/collision.ts';
import {
  BOARD_HEIGHT,
  BOARD_SIZE,
  CLEAR_ANIMATION_MS,
  DIFFICULTY_ORDER,
  MAX_LOCK_RESETS,
  RULES_VERSION,
} from '../game/rules.ts';
import {
  DEFAULT_PREFERENCES,
  SCHEMA_VERSION,
  type Preferences,
  type SessionRecord,
} from './types.ts';

function isNonNegInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0;
}

function isPieceId(v: unknown): v is PieceId {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 8;
}

function isRotation(v: unknown): v is Rotation {
  return v === 0 || v === 1 || v === 2 || v === 3;
}

function isDifficulty(v: unknown): v is Difficulty {
  return typeof v === 'string' && DIFFICULTY_ORDER.includes(v as Difficulty);
}

function isValidBoard(board: unknown): board is Uint8Array {
  const isU8 = board instanceof Uint8Array || Object.prototype.toString.call(board) === '[object Uint8Array]';
  if (!isU8) return false;
  const view = board as Uint8Array;
  if (view.length !== BOARD_SIZE) return false;
  for (let i = 0; i < view.length; i++) {
    const cell = view[i] ?? -1;
    if (cell < 0 || cell > 8) return false;
  }
  return true;
}

function isValidBag(bag: unknown): bag is readonly PieceId[] {
  if (!Array.isArray(bag) || bag.length > 8) return false;
  const seen = new Set<number>();
  for (const item of bag) {
    if (!isPieceId(item) || seen.has(item)) return false;
    seen.add(item);
  }
  return true;
}

function isValidPhase(run: Run): boolean {
  if (run.phase.kind === 'CLEAR_ANIMATION') {
    const { remainingMs, beforeClear, fullRows } = run.phase;
    if (!isNonNegInt(remainingMs) || remainingMs < 1 || remainingMs > CLEAR_ANIMATION_MS) return false;
    if (!isValidBoard(beforeClear) || !Array.isArray(fullRows) || fullRows.length === 0) return false;
    return fullRows.every((r) => isNonNegInt(r) && r < BOARD_HEIGHT);
  }
  const grounded = isGrounded(run.board, run.active);
  return run.phase.kind === 'LOCK_DELAY' ? grounded : !grounded;
}

function isValidActivePiece(run: Run): boolean {
  const { active } = run;
  if (!isPieceId(active.id) || !isRotation(active.rotation) || !isNonNegInt(active.token)) return false;
  if (!Number.isInteger(active.x) || !Number.isInteger(active.y)) return false;
  return canPlace(run.board, active.id, active.rotation, active.x, active.y);
}

function hasValidRunMeta(raw: Record<string, unknown>): boolean {
  return (
    typeof raw['runId'] === 'string' &&
    raw['runId'].length > 0 &&
    raw['rulesVersion'] === RULES_VERSION &&
    isDifficulty(raw['difficulty']) &&
    typeof raw['nickname'] === 'string' &&
    isValidBoard(raw['board'])
  );
}

function hasValidRunQueue(raw: Record<string, unknown>): boolean {
  const next = raw['next'];
  const hold = raw['hold'];
  return (
    Array.isArray(next) &&
    next.length === 2 &&
    isPieceId(next[0]) &&
    isPieceId(next[1]) &&
    isValidBag(raw['bag']) &&
    isNonNegInt(raw['rngState']) &&
    raw['rngState'] !== 0 &&
    (hold === null || isPieceId(hold)) &&
    typeof raw['holdUsed'] === 'boolean'
  );
}

function hasValidRunCounters(raw: Record<string, unknown>): boolean {
  return (
    isNonNegInt(raw['score']) &&
    isNonNegInt(raw['lines']) &&
    isNonNegInt(raw['combo']) &&
    isNonNegInt(raw['gravityMsUsed']) &&
    isNonNegInt(raw['lockMsUsed']) &&
    isNonNegInt(raw['lockResets']) &&
    raw['lockResets'] <= MAX_LOCK_RESETS &&
    isNonNegInt(raw['activeElapsedMs'])
  );
}

export function validateRun(raw: unknown): raw is Run {
  if (typeof raw !== 'object' || raw === null) return false;
  const obj = raw as Record<string, unknown>;
  if (!hasValidRunMeta(obj) || !hasValidRunQueue(obj) || !hasValidRunCounters(obj)) return false;
  const run = raw as Run;
  return isValidActivePiece(run) && isValidPhase(run);
}

export type SessionValidationResult =
  | Readonly<{ kind: 'valid'; record: SessionRecord }>
  | Readonly<{ kind: 'incompatible' }>
  | Readonly<{ kind: 'corrupt' }>;

function isIncompatibleVersion(rec: Record<string, unknown>): boolean {
  const rv = rec['rulesVersion'];
  const sv = rec['schemaVersion'];
  return (typeof rv === 'number' && rv !== RULES_VERSION) || (typeof sv === 'number' && sv !== SCHEMA_VERSION);
}

export function validateSessionRecord(raw: unknown): SessionValidationResult {
  if (typeof raw !== 'object' || raw === null) return { kind: 'corrupt' };
  const rec = raw as Record<string, unknown>;
  if (isIncompatibleVersion(rec)) return { kind: 'incompatible' };
  if (!isNonNegInt(rec['revision']) || !isNonNegInt(rec['epoch']) || typeof rec['savedAt'] !== 'string') {
    return { kind: 'corrupt' };
  }
  return validateRun(rec['run']) ? { kind: 'valid', record: raw as SessionRecord } : { kind: 'corrupt' };
}

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function boolOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function sanitisePreferences(raw: unknown): Preferences {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_PREFERENCES;
  const p = raw as Partial<Preferences>;
  const nick = typeof p.nickname === 'string' && p.nickname.trim().length > 0 ? p.nickname : DEFAULT_PREFERENCES.nickname;
  return {
    nickname: nick,
    difficulty: isDifficulty(p.difficulty) ? p.difficulty : DEFAULT_PREFERENCES.difficulty,
    musicEnabled: boolOr(p.musicEnabled, DEFAULT_PREFERENCES.musicEnabled),
    musicVolume: clampVolume(p.musicVolume, DEFAULT_PREFERENCES.musicVolume),
    sfxEnabled: boolOr(p.sfxEnabled, DEFAULT_PREFERENCES.sfxEnabled),
    sfxVolume: clampVolume(p.sfxVolume, DEFAULT_PREFERENCES.sfxVolume),
    ghostEnabled: boolOr(p.ghostEnabled, DEFAULT_PREFERENCES.ghostEnabled),
    gesturesEnabled: boolOr(p.gesturesEnabled, DEFAULT_PREFERENCES.gesturesEnabled),
    reducedMotion: boolOr(p.reducedMotion, DEFAULT_PREFERENCES.reducedMotion),
    tutorialSeen: boolOr(p.tutorialSeen, DEFAULT_PREFERENCES.tutorialSeen),
  };
}
