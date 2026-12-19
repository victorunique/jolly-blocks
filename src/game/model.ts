export type Difficulty = 'Easy' | 'Normal' | 'Hard' | 'Expert';

export type PieceId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type Rotation = 0 | 1 | 2 | 3;

export type Board = Readonly<Uint8Array>;

export type CellOffset = readonly [number, number];

export type Piece = Readonly<{
  id: PieceId;
  token: number;
  rotation: Rotation;
  x: number;
  y: number;
}>;

export type Phase =
  | Readonly<{ kind: 'FALLING' }>
  | Readonly<{ kind: 'LOCK_DELAY' }>
  | Readonly<{
      kind: 'CLEAR_ANIMATION';
      remainingMs: number;
      beforeClear: Board;
      fullRows: readonly number[];
    }>;

export interface Run {
  readonly runId: string;
  readonly rulesVersion: 1;
  readonly nickname: string;
  readonly difficulty: Difficulty;
  readonly board: Board;
  readonly active: Piece;
  readonly next: readonly [PieceId, PieceId];
  readonly bag: readonly PieceId[];
  readonly rngState: number;
  readonly hold: PieceId | null;
  readonly holdUsed: boolean;
  readonly score: number;
  readonly lines: number;
  readonly combo: number;
  readonly phase: Phase;
  readonly gravityMsUsed: number;
  readonly lockMsUsed: number;
  readonly lockResets: number;
  readonly activeElapsedMs: number;
}

export type Action =
  | 'LEFT'
  | 'RIGHT'
  | 'SOFT_STEP'
  | 'HARD_DROP'
  | 'ROTATE_CW'
  | 'ROTATE_CCW'
  | 'HOLD';

export type GameCommand = Readonly<{
  runId: string;
  pieceToken: number;
  atMs: number;
  seq: number;
  action: Action;
}>;

export type EndReason = 'HIDDEN_OCCUPIED' | 'SPAWN_BLOCKED';

export type DomainEvent =
  | Readonly<{ type: 'MOVED' | 'ROTATED' | 'HELD' | 'LOCKED' | 'LEVEL_UP' }>
  | Readonly<{ type: 'DROPPED'; cells: number; hard: boolean }>
  | Readonly<{ type: 'CLEARED'; count: number; bonus: number; allClear: boolean; combo: number }>
  | Readonly<{ type: 'ENDED'; reason: EndReason }>;

export type Final = Readonly<
  Pick<Run, 'runId' | 'rulesVersion' | 'nickname' | 'difficulty' | 'score' | 'lines' | 'activeElapsedMs'> & {
    reason: EndReason;
  }
>;

export type Transition = (
  | Readonly<{ kind: 'live'; run: Run }>
  | Readonly<{ kind: 'ended'; result: Final; finalBoard: Board }>
) &
  Readonly<{ events: readonly DomainEvent[] }>;

export type CreateRunInput = Readonly<{
  runId: string;
  nickname: string;
  difficulty: Difficulty;
  seed: number;
}>;
