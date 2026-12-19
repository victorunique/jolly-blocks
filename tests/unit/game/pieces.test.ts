import { describe, expect, it } from 'vitest';
import {
  ALL_PIECE_IDS,
  PIECE_DEFINITIONS,
  getPieceShape,
  getSpawnPosition,
} from '../../../src/game/pieces.ts';
import { BOARD_WIDTH, VISIBLE_TOP_ROW } from '../../../src/game/rules.ts';
import type { Rotation } from '../../../src/game/model.ts';

describe('pieces catalogue and rotations (AC02, AC28)', () => {
  it('defines 8 original pieces totalling exactly 31 cells with fixed colours', () => {
    expect(ALL_PIECE_IDS).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const totalCells = ALL_PIECE_IDS.reduce((sum, id) => sum + getPieceShape(id, 0).cells.length, 0);
    expect(totalCells).toBe(31);

    expect(PIECE_DEFINITIONS[1]).toMatchObject({ name: 'Pair', colour: '#42B8D5' });
    expect(PIECE_DEFINITIONS[2]).toMatchObject({ name: 'Dash', colour: '#FF9B55' });
    expect(PIECE_DEFINITIONS[3]).toMatchObject({ name: 'Bend', colour: '#8876DB' });
    expect(PIECE_DEFINITIONS[4]).toMatchObject({ name: 'Tile', colour: '#FFD05A' });
    expect(PIECE_DEFINITIONS[5]).toMatchObject({ name: 'Step', colour: '#EC80AA' });
    expect(PIECE_DEFINITIONS[6]).toMatchObject({ name: 'Hook', colour: '#F57668' });
    expect(PIECE_DEFINITIONS[7]).toMatchObject({ name: 'Pocket', colour: '#7ABC69' });
    expect(PIECE_DEFINITIONS[8]).toMatchObject({ name: 'Bridge', colour: '#799EE5' });
  });

  it('returns to exact initial occupancy after 4 clockwise rotations and swaps dimensions', () => {
    for (const id of ALL_PIECE_IDS) {
      const r0 = getPieceShape(id, 0);
      const r1 = getPieceShape(id, 1);
      const r2 = getPieceShape(id, 2);
      const r3 = getPieceShape(id, 3);

      expect(r1.width).toBe(r0.height);
      expect(r1.height).toBe(r0.width);
      expect(r2.width).toBe(r0.width);
      expect(r2.height).toBe(r0.height);
      expect(r3.width).toBe(r0.height);
      expect(r3.height).toBe(r0.width);

      const expectedCount = r0.cells.length;
      for (const rot of [0, 1, 2, 3] as readonly Rotation[]) {
        const shape = getPieceShape(id, rot);
        expect(shape.cells.length).toBe(expectedCount);
        for (const [u, v] of shape.cells) {
          expect(u).toBeGreaterThanOrEqual(0);
          expect(u).toBeLessThan(shape.width);
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThan(shape.height);
        }
      }
    }
  });

  it('detects Tile symmetry and Hook CW vertical geometry from TDD 4.4', () => {
    const tile0 = getPieceShape(4, 0);
    const tile1 = getPieceShape(4, 1);
    expect(tile1.signature).toBe(tile0.signature);

    const hookCw = getPieceShape(6, 1);
    expect(hookCw.width).toBe(2);
    expect(hookCw.height).toBe(4);
    expect(hookCw.cells).toEqual([
      [0, 0],
      [1, 0],
      [0, 1],
      [0, 2],
      [0, 3],
    ]);
  });

  it('spawns all 8 pieces centred horizontally at visible top row y=2', () => {
    for (const id of ALL_PIECE_IDS) {
      const shape = getPieceShape(id, 0);
      const pos = getSpawnPosition(id);
      expect(pos.x).toBe(Math.floor((BOARD_WIDTH - shape.width) / 2));
      expect(pos.y).toBe(VISIBLE_TOP_ROW);
    }
    expect(getSpawnPosition(2)).toEqual({ x: 3, y: 2 });
  });
});
