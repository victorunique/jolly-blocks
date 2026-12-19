import type { CellOffset, Difficulty } from './model.ts';

export const RULES_VERSION = 1 as const;
export const BOARD_WIDTH = 9;
export const BOARD_VISIBLE_HEIGHT = 18;
export const BOARD_HIDDEN_ROWS = 2;
export const BOARD_HEIGHT = BOARD_VISIBLE_HEIGHT + BOARD_HIDDEN_ROWS;
export const BOARD_SIZE = BOARD_WIDTH * BOARD_HEIGHT;
export const VISIBLE_TOP_ROW = BOARD_HIDDEN_ROWS;

export const LINES_PER_LEVEL = 8;
export const GRAVITY_DECAY = 0.88;
export const SOFT_DROP_MAX_MS = 45;
export const MAX_LOCK_RESETS = 8;
export const CLEAR_ANIMATION_MS = 160;

export const MAX_FRAME_STEP_MS = 100;

export interface DifficultyTiming {
  readonly initialMs: number;
  readonly minMs: number;
  readonly lockDelayMs: number;
}

export const DIFFICULTY_ORDER: readonly Difficulty[] = ['Easy', 'Normal', 'Hard', 'Expert'];

export const DIFFICULTY_CONFIG: Readonly<Record<Difficulty, DifficultyTiming>> = {
  Easy: { initialMs: 1200, minMs: 320, lockDelayMs: 800 },
  Normal: { initialMs: 850, minMs: 170, lockDelayMs: 650 },
  Hard: { initialMs: 570, minMs: 100, lockDelayMs: 500 },
  Expert: { initialMs: 360, minMs: 65, lockDelayMs: 350 },
};

export const WALL_KICK_OFFSETS: readonly CellOffset[] = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [-2, 0],
  [2, 0],
  [0, -1],
  [-1, -1],
  [1, -1],
  [0, -2],
  [0, -3],
];
