import type { CellOffset, PieceId, Rotation } from './model.ts';
import { BOARD_WIDTH, VISIBLE_TOP_ROW } from './rules.ts';

export interface PieceShape {
  readonly width: number;
  readonly height: number;
  readonly cells: readonly CellOffset[];
  readonly signature: string;
}

export interface PieceDefinition {
  readonly id: PieceId;
  readonly name: string;
  readonly colour: string;
  readonly pattern: string;
  readonly rotations: readonly [PieceShape, PieceShape, PieceShape, PieceShape];
}

export const ALL_PIECE_IDS: readonly PieceId[] = [1, 2, 3, 4, 5, 6, 7, 8];

function compareCells(a: CellOffset, b: CellOffset): number {
  return a[1] !== b[1] ? a[1] - b[1] : a[0] - b[0];
}

function makeShape(width: number, height: number, rawCells: readonly CellOffset[]): PieceShape {
  const cells = [...rawCells].sort(compareCells);
  const signature = cells.map(([u, v]) => `${u},${v}`).join(';');
  return { width, height, cells, signature };
}

function parsePattern(pattern: string): PieceShape {
  const rows = pattern.split('/');
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const cells: CellOffset[] = [];
  for (let v = 0; v < height; v++) {
    const row = rows[v] ?? '';
    for (let u = 0; u < width; u++) {
      if (row[u] === '#') {
        cells.push([u, v]);
      }
    }
  }
  return makeShape(width, height, cells);
}

function rotateClockwise(shape: PieceShape): PieceShape {
  const nextCells: CellOffset[] = shape.cells.map(([u, v]) => [shape.height - 1 - v, u]);
  return makeShape(shape.height, shape.width, nextCells);
}

function buildDefinition(
  id: PieceId,
  name: string,
  colour: string,
  pattern: string,
): PieceDefinition {
  const r0 = parsePattern(pattern);
  const r1 = rotateClockwise(r0);
  const r2 = rotateClockwise(r1);
  const r3 = rotateClockwise(r2);
  return { id, name, colour, pattern, rotations: [r0, r1, r2, r3] };
}

export const PIECE_DEFINITIONS: Readonly<Record<PieceId, PieceDefinition>> = {
  1: buildDefinition(1, 'Pair', '#42B8D5', '##'),
  2: buildDefinition(2, 'Dash', '#FF9B55', '###'),
  3: buildDefinition(3, 'Bend', '#8876DB', '#./##'),
  4: buildDefinition(4, 'Tile', '#FFD05A', '##/##'),
  5: buildDefinition(5, 'Step', '#EC80AA', '.##/##.'),
  6: buildDefinition(6, 'Hook', '#F57668', '#.../####'),
  7: buildDefinition(7, 'Pocket', '#7ABC69', '##/##/#.'),
  8: buildDefinition(8, 'Bridge', '#799EE5', '#.#/###'),
};

export function getPieceShape(id: PieceId, rotation: Rotation): PieceShape {
  return PIECE_DEFINITIONS[id].rotations[rotation];
}

export function getSpawnPosition(id: PieceId): Readonly<{ x: number; y: number }> {
  const shape = getPieceShape(id, 0);
  return {
    x: Math.floor((BOARD_WIDTH - shape.width) / 2),
    y: VISIBLE_TOP_ROW,
  };
}
