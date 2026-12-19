import type { PieceId } from './model.ts';

export interface ShuffleResult {
  readonly bag: readonly PieceId[];
  readonly rngState: number;
}

export interface DrawResult {
  readonly piece: PieceId;
  readonly bag: readonly PieceId[];
  readonly rngState: number;
}

function nextXorshift32(state: number): number {
  let s = state;
  s ^= s << 13;
  s ^= s >>> 17;
  s ^= s << 5;
  return s >>> 0;
}

export function shuffleBag(seed: number): ShuffleResult {
  let s = seed >>> 0 || 1;
  const bag: PieceId[] = [1, 2, 3, 4, 5, 6, 7, 8];
  for (let i = 7; i > 0; i--) {
    s = nextXorshift32(s);
    const j = Math.floor((s / 4294967296) * (i + 1));
    const current = bag[i];
    const swap = bag[j];
    if (current !== undefined && swap !== undefined) {
      bag[i] = swap;
      bag[j] = current;
    }
  }
  return { bag, rngState: s };
}

export function drawPiece(bag: readonly PieceId[], rngState: number): DrawResult {
  if (bag.length > 0) {
    const [piece, ...rest] = bag;
    if (piece !== undefined) {
      return { piece, bag: rest, rngState };
    }
  }
  const refilled = shuffleBag(rngState);
  const [piece, ...rest] = refilled.bag;
  return {
    piece: piece ?? 1,
    bag: rest,
    rngState: refilled.rngState,
  };
}
