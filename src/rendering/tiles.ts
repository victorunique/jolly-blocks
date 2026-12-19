import type { PieceId } from '../game/model.ts';
import { ALL_PIECE_IDS, PIECE_DEFINITIONS } from '../game/pieces.ts';

const INK_COLOUR = '#382C50';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTileCanvas(colour: string, cellSize: number, dpr: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(cellSize * dpr));
  canvas.height = Math.max(1, Math.round(cellSize * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.setTransform(canvas.width / cellSize, 0, 0, canvas.height / cellSize, 0, 0);
  const gap = cellSize >= 20 ? 1.5 : 1;
  const stroke = cellSize >= 18 ? 1.5 : 1;
  const inset = gap * 0.5 + stroke * 0.5;
  const size = Math.max(2, cellSize - inset * 2);
  const radius = Math.max(2, Math.min(size * 0.22, 7));

  drawRoundedRect(ctx, inset, inset, size, size, radius);
  ctx.fillStyle = colour;
  ctx.fill();

  if (cellSize >= 15) {
    drawTileShading(ctx, inset, size, radius);
  }

  drawRoundedRect(ctx, inset, inset, size, size, radius);
  ctx.lineWidth = stroke;
  ctx.strokeStyle = INK_COLOUR;
  ctx.stroke();
  return canvas;
}

function drawTileShading(
  ctx: CanvasRenderingContext2D,
  inset: number,
  size: number,
  radius: number,
): void {
  ctx.save();
  drawRoundedRect(ctx, inset, inset, size, size, radius);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.fillRect(inset, inset, size, Math.max(2, size * 0.22));
  ctx.fillStyle = 'rgba(56, 44, 80, 0.14)';
  ctx.fillRect(inset, inset + size * 0.82, size, size * 0.18);
  ctx.restore();
}

export class TileSpriteCache {
  private cellSize = 0;
  private dpr = 0;
  private readonly sprites = new Map<PieceId, HTMLCanvasElement>();

  public ensure(cellSize: number, dpr: number): void {
    if (this.cellSize === cellSize && this.dpr === dpr && this.sprites.size > 0) {
      return;
    }
    this.cellSize = cellSize;
    this.dpr = dpr;
    this.sprites.clear();
    for (const id of ALL_PIECE_IDS) {
      const def = PIECE_DEFINITIONS[id];
      this.sprites.set(id, drawTileCanvas(def.colour, cellSize, dpr));
    }
  }

  public get(id: PieceId): HTMLCanvasElement | undefined {
    return this.sprites.get(id);
  }
}
