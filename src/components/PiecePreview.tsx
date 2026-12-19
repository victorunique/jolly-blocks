import type { ReactElement } from 'react';
import type { PieceId } from '../game/model.ts';
import { PIECE_DEFINITIONS, getPieceShape } from '../game/pieces.ts';
import { EMPTY_VALUE } from '../content/en-GB.ts';

interface PiecePreviewProps {
  readonly pieceId: PieceId | null;
  readonly cellPx?: number;
  readonly label?: string;
}

function EmptySlot({ boxW, boxH, label }: { readonly boxW: number; readonly boxH: number; readonly label: string }): ReactElement {
  return (
    <span
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: boxW, height: boxH, color: 'var(--color-muted)', fontWeight: 700 }}
      aria-label={label}
    >
      {EMPTY_VALUE}
    </span>
  );
}

function PreviewCell({ x, y, size, rx, colour, cellPx }: {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly rx: number;
  readonly colour: string;
  readonly cellPx: number;
}): ReactElement {
  return (
    <g>
      <rect x={x} y={y} width={size} height={size} rx={rx} fill={colour} stroke="#382C50" strokeWidth={cellPx >= 15 ? 1.4 : 1.1} />
      {cellPx >= 15 && (
        <rect x={x + 1.5} y={y + 1.5} width={Math.max(1, size - 3)} height={Math.max(2, size * 0.22)} rx={1.5} fill="rgba(255,255,255,0.34)" />
      )}
    </g>
  );
}

export function PiecePreview({ pieceId, cellPx = 14, label }: PiecePreviewProps): ReactElement {
  const boxW = cellPx * 4;
  const boxH = cellPx * 3;
  if (pieceId === null) return <EmptySlot boxW={boxW} boxH={boxH} label={label ?? 'Empty'} />;
  const def = PIECE_DEFINITIONS[pieceId];
  const shape = getPieceShape(pieceId, 0);
  const offsetX = (boxW - shape.width * cellPx) / 2;
  const offsetY = (boxH - shape.height * cellPx) / 2;
  const gap = cellPx >= 15 ? 1.5 : 1;
  const size = Math.max(4, cellPx - gap * 2);
  const rx = Math.max(2, size * 0.22);
  return (
    <svg width={boxW} height={boxH} viewBox={`0 0 ${boxW} ${boxH}`} role="img" aria-label={label ?? def.name}>
      {shape.cells.map(([u, v]) => (
        <PreviewCell key={`${u}-${v}`} x={offsetX + u * cellPx + gap} y={offsetY + v * cellPx + gap} size={size} rx={rx} colour={def.colour} cellPx={cellPx} />
      ))}
    </svg>
  );
}
