import type { Difficulty, Final, PieceId, Run } from '../game/model.ts';
import { computeLevel } from '../game/scoring.ts';

export type SaveStatus = 'idle' | 'pending' | 'saved' | 'failed' | 'memory';

export interface BannerNotice {
  readonly id: number;
  readonly text: string;
}

export interface HudSnapshot {
  readonly status: 'idle' | 'playing' | 'paused' | 'ended';
  readonly runId: string | null;
  readonly nickname: string;
  readonly difficulty: Difficulty;
  readonly score: number;
  readonly bestScore: number | null;
  readonly lines: number;
  readonly level: number;
  readonly hold: PieceId | null;
  readonly holdUsed: boolean;
  readonly next: readonly [PieceId, PieceId] | null;
  readonly banner: BannerNotice | null;
  readonly finalResult: Final | null;
  readonly saveStatus: SaveStatus;
  readonly retainedInTop100: boolean;
  readonly isNewBest: boolean;
  readonly previousBest: number | null;
  readonly saveError: string | null;
}

export const INITIAL_HUD_SNAPSHOT: HudSnapshot = {
  status: 'idle',
  runId: null,
  nickname: 'Player',
  difficulty: 'Normal',
  score: 0,
  bestScore: null,
  lines: 0,
  level: 1,
  hold: null,
  holdUsed: false,
  next: null,
  banner: null,
  finalResult: null,
  saveStatus: 'idle',
  retainedInTop100: false,
  isNewBest: false,
  previousBest: null,
  saveError: null,
};

function isSameHud(prev: HudSnapshot, run: Run, status: 'playing' | 'paused', level: number): boolean {
  const sameStats =
    prev.status === status &&
    prev.runId === run.runId &&
    prev.score === run.score &&
    prev.lines === run.lines &&
    prev.level === level;
  const samePieces =
    prev.hold === run.hold &&
    prev.holdUsed === run.holdUsed &&
    prev.next?.[0] === run.next[0] &&
    prev.next[1] === run.next[1];
  return sameStats && samePieces;
}

export function deriveHudFromRun(
  prev: HudSnapshot,
  run: Run,
  status: 'playing' | 'paused',
): HudSnapshot {
  const level = computeLevel(run.lines);
  if (isSameHud(prev, run, status, level)) return prev;
  return {
    ...prev,
    status,
    runId: run.runId,
    nickname: run.nickname,
    difficulty: run.difficulty,
    score: run.score,
    lines: run.lines,
    level,
    hold: run.hold,
    holdUsed: run.holdUsed,
    next: run.next,
    finalResult: null,
  };
}

export class UiStore {
  private snapshot: HudSnapshot = INITIAL_HUD_SNAPSHOT;
  private readonly listeners = new Set<() => void>();

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): HudSnapshot => this.snapshot;

  public update(next: HudSnapshot): void {
    if (next === this.snapshot) return;
    this.snapshot = next;
    for (const listener of this.listeners) {
      listener();
    }
  }
}
