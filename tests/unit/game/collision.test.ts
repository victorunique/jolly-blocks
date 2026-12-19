import { describe, expect, it } from 'vitest';
import { canPlace, landingDistance } from '../../../src/game/collision.ts';
import { tryRotate } from '../../../src/game/rotation.ts';
import { BOARD_SIZE, BOARD_WIDTH } from '../../../src/game/rules.ts';
import type { Piece } from '../../../src/game/model.ts';

function emptyBoard(): Uint8Array {
  return new Uint8Array(BOARD_SIZE);
}

describe('collision, landing projection, and wall/floor kicks (AC02, AC03, AC05)', () => {
  it('rejects out-of-bounds and occupied cells', () => {
    const board = emptyBoard();
    board[19 * BOARD_WIDTH + 4] = 1;

    expect(canPlace(board, 2, 0, 3, 2)).toBe(true);
    expect(canPlace(board, 2, 0, -1, 2)).toBe(false);
    expect(canPlace(board, 2, 0, 7, 2)).toBe(false);
    expect(canPlace(board, 2, 0, 3, 20)).toBe(false);
    expect(canPlace(board, 2, 0, 3, 19)).toBe(false);
  });

  it('computes exact landingDistance and stops at overhangs', () => {
    const board = emptyBoard();
    const dash: Piece = { id: 2, token: 1, rotation: 0, x: 3, y: 2 };
    expect(landingDistance(board, dash)).toBe(17);

    // Place a single cell obstacle at (4, 10) leaving empty space below
    board[10 * BOARD_WIDTH + 4] = 5;
    expect(landingDistance(board, dash)).toBe(7);

    // Already grounded => distance 0
    const grounded: Piece = { id: 2, token: 1, rotation: 0, x: 3, y: 9 };
    expect(landingDistance(board, grounded)).toBe(0);
  });

  it('applies exact wall and floor kick sequence including (0,-2) for Dash on floor', () => {
    const board = emptyBoard();
    // TDD 4.4 fixture: horizontal Dash at (3,19) rotating CW -> first valid offset (0,-2) -> (3,17)
    const dashOnFloor: Piece = { id: 2, token: 1, rotation: 0, x: 3, y: 19 };
    const rotated = tryRotate(board, dashOnFloor, 1);
    expect(rotated).toEqual({ id: 2, token: 1, rotation: 1, x: 3, y: 17 });

    // Counter-clockwise from vertical at right wall kicks left
    const hookAtRight: Piece = { id: 6, token: 2, rotation: 1, x: 7, y: 5 };
    const kicked = tryRotate(board, hookAtRight, -1);
    expect(kicked).not.toBeNull();
    expect(kicked?.x).toBe(5);
    expect(kicked?.y).toBe(5);
  });

  it('returns null for symmetrical Tile rotation or completely blocked rotation', () => {
    const board = emptyBoard();
    const tile: Piece = { id: 4, token: 1, rotation: 0, x: 3, y: 5 };
    expect(tryRotate(board, tile, 1)).toBeNull();

    // Fill every cell except (3,10),(4,10),(5,10) so Dash cannot rotate anywhere
    board.fill(1);
    board[10 * BOARD_WIDTH + 3] = 0;
    board[10 * BOARD_WIDTH + 4] = 0;
    board[10 * BOARD_WIDTH + 5] = 0;
    const trapped: Piece = { id: 2, token: 1, rotation: 0, x: 3, y: 10 };
    expect(tryRotate(board, trapped, 1)).toBeNull();
  });
});
