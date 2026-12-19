import type { Board, Piece, PieceId, Run } from '../game/model.ts';
import { landingDistance } from '../game/collision.ts';
import { getPieceShape } from '../game/pieces.ts';
import {
  BOARD_HEIGHT,
  BOARD_HIDDEN_ROWS,
  BOARD_VISIBLE_HEIGHT,
  BOARD_WIDTH,
  CLEAR_ANIMATION_MS,
} from '../game/rules.ts';
import { computeBoardGeometry, type BoardGeometry } from './geometry.ts';
import { TileSpriteCache } from './tiles.ts';

const BOARD_BG = '#F3E9F8';
const GRID_COLOUR = '#DED1E6';
const GHOST_COLOUR = '#6950BC';

export interface RenderOptions {
  readonly ghostEnabled: boolean;
  readonly reducedMotion: boolean;
}

export class BoardRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly sprites = new TileSpriteCache();
  private geometry: BoardGeometry = computeBoardGeometry(252, 504, 1);

  public constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  public getGeometry(): BoardGeometry {
    return this.geometry;
  }

  public resize(availableWidth: number, availableHeight: number, dpr: number): BoardGeometry {
    this.geometry = computeBoardGeometry(availableWidth, availableHeight, dpr);
    this.canvas.width = this.geometry.bufferWidth;
    this.canvas.height = this.geometry.bufferHeight;
    this.canvas.style.width = `${this.geometry.cssWidth}px`;
    this.canvas.style.height = `${this.geometry.cssHeight}px`;
    this.sprites.ensure(this.geometry.cellSize, this.geometry.dpr);
    return this.geometry;
  }

  public render(run: Run, options: RenderOptions): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const { cssWidth, cssHeight, bufferWidth, bufferHeight, cellSize } = this.geometry;
    ctx.setTransform(bufferWidth / cssWidth, 0, 0, bufferHeight / cssHeight, 0, 0);
    this.drawGrid(ctx, cssWidth, cssHeight, cellSize);

    if (run.phase.kind === 'CLEAR_ANIMATION') {
      this.drawLockedBoard(ctx, run.phase.beforeClear, cellSize);
      this.drawClearRows(ctx, run.phase.fullRows, run.phase.remainingMs, cellSize, options.reducedMotion);
      return;
    }

    this.drawLockedBoard(ctx, run.board, cellSize);
    if (options.ghostEnabled) {
      this.drawGhost(ctx, run.board, run.active, cellSize);
    }
    this.drawPiece(ctx, run.active, cellSize);
  }

  private drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number, s: number): void {
    ctx.fillStyle = BOARD_BG;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = GRID_COLOUR;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 1; x < BOARD_WIDTH; x++) {
      const px = x * s + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
    }
    for (let y = 1; y < BOARD_VISIBLE_HEIGHT; y++) {
      const py = y * s + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
    }
    ctx.stroke();
  }

  private drawLockedBoard(ctx: CanvasRenderingContext2D, board: Board, s: number): void {
    for (let y = BOARD_HIDDEN_ROWS; y < BOARD_HEIGHT; y++) {
      for (let x = 0; x < BOARD_WIDTH; x++) {
        const cell = board[y * BOARD_WIDTH + x] ?? 0;
        if (cell >= 1 && cell <= 8) {
          this.drawCell(ctx, cell as PieceId, x, y - BOARD_HIDDEN_ROWS, s);
        }
      }
    }
  }

  private drawPiece(ctx: CanvasRenderingContext2D, piece: Piece, s: number): void {
    const shape = getPieceShape(piece.id, piece.rotation);
    for (const [u, v] of shape.cells) {
      const vy = piece.y + v - BOARD_HIDDEN_ROWS;
      if (vy >= 0) {
        this.drawCell(ctx, piece.id, piece.x + u, vy, s);
      }
    }
  }

  private drawCell(ctx: CanvasRenderingContext2D, id: PieceId, vx: number, vy: number, s: number): void {
    const sprite = this.sprites.get(id);
    if (sprite) {
      ctx.drawImage(sprite, vx * s, vy * s, s, s);
    }
  }

  private drawGhost(ctx: CanvasRenderingContext2D, board: Board, piece: Piece, s: number): void {
    const dist = landingDistance(board, piece);
    if (dist <= 0) return;
    const shape = getPieceShape(piece.id, piece.rotation);
    const pad = s >= 20 ? 2 : 1.5;
    const size = Math.max(2, s - pad * 2);
    const radius = Math.max(2, Math.min(size * 0.22, 6));
    ctx.save();
    ctx.strokeStyle = GHOST_COLOUR;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    for (const [u, v] of shape.cells) {
      const vy = piece.y + dist + v - BOARD_HIDDEN_ROWS;
      if (vy >= 0) {
        strokeRoundedRect(ctx, (piece.x + u) * s + pad, vy * s + pad, size, size, radius);
      }
    }
    ctx.restore();
  }

  private drawClearRows(
    ctx: CanvasRenderingContext2D,
    fullRows: readonly number[],
    remainingMs: number,
    s: number,
    reducedMotion: boolean,
  ): void {
    const progress = 1 - remainingMs / CLEAR_ANIMATION_MS;
    const alpha = reducedMotion ? 0.35 : 0.25 + Math.sin(progress * Math.PI) * 0.4;
    ctx.save();
    for (const row of fullRows) {
      const vy = row - BOARD_HIDDEN_ROWS;
      if (vy < 0) continue;
      ctx.fillStyle = `rgba(255, 252, 246, ${alpha.toFixed(2)})`;
      ctx.fillRect(0, vy * s, BOARD_WIDTH * s, s);
      ctx.strokeStyle = GHOST_COLOUR;
      ctx.lineWidth = 2;
      ctx.strokeRect(1, vy * s + 1, BOARD_WIDTH * s - 2, s - 2);
    }
    ctx.restore();
  }
}

function strokeRoundedRect(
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
  ctx.stroke();
}
