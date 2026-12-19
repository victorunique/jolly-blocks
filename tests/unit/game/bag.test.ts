import { describe, expect, it } from 'vitest';
import { drawPiece, shuffleBag } from '../../../src/game/bag.ts';
import type { PieceId } from '../../../src/game/model.ts';

describe('deterministic 8-piece shuffle bag (AC07)', () => {
  it('matches TDD 4.1 reference vectors for seed 1 and subsequent bag', () => {
    const first = shuffleBag(1);
    expect(first.bag).toEqual([2, 6, 5, 3, 7, 4, 8, 1]);
    expect(first.rngState).toBe(632435482);

    const second = shuffleBag(first.rngState);
    expect(second.bag).toEqual([6, 8, 3, 2, 7, 5, 4, 1]);
    expect(second.rngState).toBe(82049198);
  });

  it('replaces seed 0 with 1', () => {
    expect(shuffleBag(0)).toEqual(shuffleBag(1));
  });

  it('draws from left to right and only shuffles next bag when remaining bag is empty', () => {
    const initial = shuffleBag(1);
    let bag: readonly PieceId[] = initial.bag;
    let rngState = initial.rngState;
    const drawn: PieceId[] = [];

    for (let i = 0; i < 16; i++) {
      const step = drawPiece(bag, rngState);
      drawn.push(step.piece);
      bag = step.bag;
      rngState = step.rngState;
    }

    expect(drawn).toEqual([2, 6, 5, 3, 7, 4, 8, 1, 6, 8, 3, 2, 7, 5, 4, 1]);
    expect(bag).toEqual([]);
    expect(rngState).toBe(82049198);
  });
});
