import type { Board, Run } from './model.ts';
import { canPlace, isGrounded } from './collision.ts';
import {
  BOARD_HEIGHT,
  BOARD_SIZE,
  BOARD_WIDTH,
  CLEAR_ANIMATION_MS,
  MAX_LOCK_RESETS,
} from './rules.ts';

function hasFullRow(board: Board): boolean {
  for (let y = 0; y < BOARD_HEIGHT; y++) {
    let full = true;
    for (let x = 0; x < BOARD_WIDTH; x++) {
      if (board[y * BOARD_WIDTH + x] === 0) {
        full = false;
        break;
      }
    }
    if (full) return true;
  }
  return false;
}

function assertBoardValid(board: Board): void {
  if (board.length !== BOARD_SIZE) {
    throw new Error(`Invalid board length: ${board.length}`);
  }
  for (let i = 0; i < board.length; i++) {
    const cell = board[i] ?? -1;
    if (cell < 0 || cell > 8) {
      throw new Error(`Invalid board cell value ${cell} at ${i}`);
    }
  }
}

function assertPhaseValid(run: Run): void {
  if (run.phase.kind === 'CLEAR_ANIMATION') {
    const { remainingMs, fullRows, beforeClear } = run.phase;
    assertBoardValid(beforeClear);
    if (remainingMs < 1 || remainingMs > CLEAR_ANIMATION_MS || fullRows.length === 0) {
      throw new Error('Invalid CLEAR_ANIMATION phase');
    }
    return;
  }
  if (hasFullRow(run.board)) {
    throw new Error('Stable board must not contain full rows');
  }
  const grounded = isGrounded(run.board, run.active);
  if (run.phase.kind === 'LOCK_DELAY' && !grounded) {
    throw new Error('LOCK_DELAY requires active piece to be grounded');
  }
  if (run.phase.kind === 'FALLING' && grounded) {
    throw new Error('FALLING requires active piece not to be grounded');
  }
}

export function assertRunInvariants(run: Run): void {
  assertBoardValid(run.board);
  if (!canPlace(run.board, run.active.id, run.active.rotation, run.active.x, run.active.y)) {
    throw new Error('Active piece overlaps locked cells or bounds');
  }
  if (run.rngState === 0 || run.lockResets < 0 || run.lockResets > MAX_LOCK_RESETS) {
    throw new Error('Invalid rngState or lockResets');
  }
  if (new Set(run.bag).size !== run.bag.length) {
    throw new Error('Duplicate piece IDs in remaining bag');
  }
  assertPhaseValid(run);
}
