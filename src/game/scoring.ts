import type { Board, Difficulty } from './model.ts';
import {
  DIFFICULTY_CONFIG,
  GRAVITY_DECAY,
  LINES_PER_LEVEL,
  SOFT_DROP_MAX_MS,
} from './rules.ts';

export interface LockScoreResult {
  readonly points: number;
  readonly nextCombo: number;
  readonly allClear: boolean;
}

export function computeLevel(totalLines: number): number {
  return 1 + Math.floor(totalLines / LINES_PER_LEVEL);
}

export function computeGravityMs(difficulty: Difficulty, level: number): number {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const raw = Math.round(cfg.initialMs * GRAVITY_DECAY ** (level - 1));
  return Math.max(cfg.minMs, raw);
}

export function computeSoftDropMs(difficulty: Difficulty, level: number): number {
  return Math.min(SOFT_DROP_MAX_MS, computeGravityMs(difficulty, level));
}

export function addScoreSaturated(current: number, delta: number): number {
  if (delta <= 0) {
    return current;
  }
  if (Number.MAX_SAFE_INTEGER - current <= delta) {
    return Number.MAX_SAFE_INTEGER;
  }
  return current + delta;
}

export function isBoardEmpty(board: Board): boolean {
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== 0) {
      return false;
    }
  }
  return true;
}

export function scoreLock(
  levelBeforeClear: number,
  comboBeforeLock: number,
  clearedRows: number,
  compactedBoard: Board,
): LockScoreResult {
  if (clearedRows <= 0) {
    return { points: 0, nextCombo: 0, allClear: false };
  }
  const nextCombo = comboBeforeLock + 1;
  const allClear = isBoardEmpty(compactedBoard);
  const lineBase = 50 * clearedRows * (clearedRows + 1);
  const comboBase = nextCombo >= 2 ? 30 * (nextCombo - 1) : 0;
  const allClearBase = allClear ? 250 : 0;
  const totalBase = lineBase + comboBase + allClearBase;
  const maxSafeLevel = Math.floor(Number.MAX_SAFE_INTEGER / totalBase);
  const points = levelBeforeClear > maxSafeLevel
    ? Number.MAX_SAFE_INTEGER
    : levelBeforeClear * totalBase;
  return { points, nextCombo, allClear };
}
