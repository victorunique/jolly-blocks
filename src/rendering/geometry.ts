import { BOARD_VISIBLE_HEIGHT, BOARD_WIDTH } from '../game/rules.ts';

export const MAX_RENDER_DPR = 2;

export interface BoardGeometry {
  readonly cellSize: number;
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly dpr: number;
  readonly bufferWidth: number;
  readonly bufferHeight: number;
}

export function computeBoardGeometry(
  availableWidth: number,
  availableHeight: number,
  devicePixelRatio: number,
): BoardGeometry {
  const safeW = Math.max(BOARD_WIDTH, Math.floor(availableWidth));
  const safeH = Math.max(BOARD_VISIBLE_HEIGHT, Math.floor(availableHeight));
  const cellSize = Math.max(8, Math.floor(Math.min(safeW / BOARD_WIDTH, safeH / BOARD_VISIBLE_HEIGHT)));
  const cssWidth = cellSize * BOARD_WIDTH;
  const cssHeight = cellSize * BOARD_VISIBLE_HEIGHT;
  const rawDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const dpr = Math.min(rawDpr, MAX_RENDER_DPR);
  const bufferWidth = Math.max(1, Math.round(cssWidth * dpr));
  const bufferHeight = Math.max(1, Math.round(cssHeight * dpr));
  return { cellSize, cssWidth, cssHeight, dpr, bufferWidth, bufferHeight };
}
