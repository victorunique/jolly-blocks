import type { Board, Piece, PieceId, Rotation } from './model.ts';
import { getPieceShape } from './pieces.ts';
import { BOARD_HEIGHT, BOARD_WIDTH } from './rules.ts';

export function canPlace(
  board: Board,
  id: PieceId,
  rotation: Rotation,
  x: number,
  y: number,
): boolean {
  const shape = getPieceShape(id, rotation);
  for (const [u, v] of shape.cells) {
    const wx = x + u;
    const wy = y + v;
    if (wx < 0 || wx >= BOARD_WIDTH || wy < 0 || wy >= BOARD_HEIGHT) {
      return false;
    }
    if ((board[wy * BOARD_WIDTH + wx] ?? 1) !== 0) {
      return false;
    }
  }
  return true;
}

export function isGrounded(board: Board, piece: Piece): boolean {
  return !canPlace(board, piece.id, piece.rotation, piece.x, piece.y + 1);
}

export function landingDistance(board: Board, piece: Piece): number {
  let distance = 0;
  while (
    distance < BOARD_HEIGHT &&
    canPlace(board, piece.id, piece.rotation, piece.x, piece.y + distance + 1)
  ) {
    distance += 1;
  }
  return distance;
}
