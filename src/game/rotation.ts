import type { Board, Piece, Rotation } from './model.ts';
import { canPlace } from './collision.ts';
import { getPieceShape } from './pieces.ts';
import { WALL_KICK_OFFSETS } from './rules.ts';

export function nextRotation(rotation: Rotation, direction: 1 | -1): Rotation {
  return (((rotation + direction) % 4) + 4) % 4 as Rotation;
}

export function tryRotate(board: Board, piece: Piece, direction: 1 | -1): Piece | null {
  const targetRot = nextRotation(piece.rotation, direction);
  const currentShape = getPieceShape(piece.id, piece.rotation);
  const targetShape = getPieceShape(piece.id, targetRot);
  if (currentShape.signature === targetShape.signature) {
    return null;
  }
  for (const [dx, dy] of WALL_KICK_OFFSETS) {
    const nx = piece.x + dx;
    const ny = piece.y + dy;
    if (canPlace(board, piece.id, targetRot, nx, ny)) {
      return { ...piece, rotation: targetRot, x: nx, y: ny };
    }
  }
  return null;
}
