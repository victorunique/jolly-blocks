import type {
  Action,
  Board,
  CreateRunInput,
  DomainEvent,
  EndReason,
  Final,
  GameCommand,
  Phase,
  Piece,
  PieceId,
  Run,
  Transition,
} from './model.ts';
import { drawPiece, shuffleBag } from './bag.ts';
import { canPlace, isGrounded, landingDistance } from './collision.ts';
import { getPieceShape, getSpawnPosition } from './pieces.ts';
import { tryRotate } from './rotation.ts';
import {
  BOARD_HEIGHT,
  BOARD_HIDDEN_ROWS,
  BOARD_SIZE,
  BOARD_WIDTH,
  CLEAR_ANIMATION_MS,
  DIFFICULTY_CONFIG,
  MAX_LOCK_RESETS,
  RULES_VERSION,
} from './rules.ts';
import { addScoreSaturated, computeGravityMs, computeLevel, scoreLock } from './scoring.ts';

function spawnPiece(id: PieceId, token: number): Piece {
  const pos = getSpawnPosition(id);
  return { id, token, rotation: 0, x: pos.x, y: pos.y };
}

function phaseForPiece(board: Board, piece: Piece): Phase {
  return isGrounded(board, piece) ? { kind: 'LOCK_DELAY' } : { kind: 'FALLING' };
}

export function createRun(input: CreateRunInput): Run {
  const initial = shuffleBag(input.seed);
  const first = drawPiece(initial.bag, initial.rngState);
  const second = drawPiece(first.bag, first.rngState);
  const third = drawPiece(second.bag, second.rngState);
  const board = new Uint8Array(BOARD_SIZE);
  const active = spawnPiece(first.piece, 1);
  return {
    runId: input.runId,
    rulesVersion: RULES_VERSION,
    nickname: input.nickname,
    difficulty: input.difficulty,
    board,
    active,
    next: [second.piece, third.piece],
    bag: third.bag,
    rngState: third.rngState,
    hold: null,
    holdUsed: false,
    score: 0,
    lines: 0,
    combo: 0,
    phase: phaseForPiece(board, active),
    gravityMsUsed: 0,
    lockMsUsed: 0,
    lockResets: 0,
    activeElapsedMs: 0,
  };
}

function mergePieceToBoard(board: Board, piece: Piece): Uint8Array {
  const merged = new Uint8Array(board);
  const shape = getPieceShape(piece.id, piece.rotation);
  for (const [u, v] of shape.cells) {
    merged[(piece.y + v) * BOARD_WIDTH + (piece.x + u)] = piece.id;
  }
  return merged;
}

function findFullRows(board: Board): number[] {
  const fullRows: number[] = [];
  for (let y = 0; y < BOARD_HEIGHT; y++) {
    let isFull = true;
    for (let x = 0; x < BOARD_WIDTH; x++) {
      if (board[y * BOARD_WIDTH + x] === 0) {
        isFull = false;
        break;
      }
    }
    if (isFull) fullRows.push(y);
  }
  return fullRows;
}

function compactBoard(merged: Board, fullRows: readonly number[]): Uint8Array {
  if (fullRows.length === 0) {
    return new Uint8Array(merged);
  }
  const fullSet = new Set(fullRows);
  const compacted = new Uint8Array(BOARD_SIZE);
  let writeRow = BOARD_HEIGHT - 1;
  for (let readRow = BOARD_HEIGHT - 1; readRow >= 0; readRow--) {
    if (fullSet.has(readRow)) continue;
    const srcOffset = readRow * BOARD_WIDTH;
    const dstOffset = writeRow * BOARD_WIDTH;
    compacted.set(merged.subarray(srcOffset, srcOffset + BOARD_WIDTH), dstOffset);
    writeRow -= 1;
  }
  return compacted;
}

function hasHiddenOccupancy(board: Board): boolean {
  const limit = BOARD_HIDDEN_ROWS * BOARD_WIDTH;
  for (let i = 0; i < limit; i++) {
    if (board[i] !== 0) return true;
  }
  return false;
}

function buildEndTransition(
  run: Run,
  board: Board,
  score: number,
  lines: number,
  reason: EndReason,
  events: DomainEvent[],
): Transition {
  events.push({ type: 'ENDED', reason });
  const result: Final = {
    runId: run.runId,
    rulesVersion: run.rulesVersion,
    nickname: run.nickname,
    difficulty: run.difficulty,
    score,
    lines,
    activeElapsedMs: run.activeElapsedMs,
    reason,
  };
  return { kind: 'ended', result, finalBoard: board, events };
}

interface LockOutcome {
  readonly merged: Board;
  readonly compacted: Board;
  readonly fullRows: readonly number[];
  readonly score: number;
  readonly lines: number;
  readonly combo: number;
}

function applyLock(run: Run, events: DomainEvent[]): Transition {
  const merged = mergePieceToBoard(run.board, run.active);
  const fullRows = findFullRows(merged);
  const compacted = compactBoard(merged, fullRows);
  const oldLevel = computeLevel(run.lines);
  const lockScore = scoreLock(oldLevel, run.combo, fullRows.length, compacted);
  const score = addScoreSaturated(run.score, lockScore.points);
  const lines = run.lines + fullRows.length;
  emitLockEvents(events, fullRows.length, lockScore, computeLevel(lines) > oldLevel);
  if (hasHiddenOccupancy(compacted)) {
    return buildEndTransition(run, compacted, score, lines, 'HIDDEN_OCCUPIED', events);
  }
  return spawnAfterLock(
    run,
    { merged, compacted, fullRows, score, lines, combo: lockScore.nextCombo },
    events,
  );
}

function emitLockEvents(
  events: DomainEvent[],
  cleared: number,
  lockScore: Readonly<{ points: number; nextCombo: number; allClear: boolean }>,
  leveledUp: boolean,
): void {
  events.push({ type: 'LOCKED' });
  if (cleared > 0) {
    events.push({
      type: 'CLEARED',
      count: cleared,
      bonus: lockScore.points,
      allClear: lockScore.allClear,
      combo: lockScore.nextCombo,
    });
  }
  if (leveledUp) events.push({ type: 'LEVEL_UP' });
}

function spawnAfterLock(run: Run, outcome: LockOutcome, events: DomainEvent[]): Transition {
  const replacement = drawPiece(run.bag, run.rngState);
  const active = spawnPiece(run.next[0], run.active.token + 1);
  if (!canPlace(outcome.compacted, active.id, active.rotation, active.x, active.y)) {
    return buildEndTransition(run, outcome.compacted, outcome.score, outcome.lines, 'SPAWN_BLOCKED', events);
  }
  const phase: Phase =
    outcome.fullRows.length > 0
      ? { kind: 'CLEAR_ANIMATION', remainingMs: CLEAR_ANIMATION_MS, beforeClear: outcome.merged, fullRows: outcome.fullRows }
      : phaseForPiece(outcome.compacted, active);
  const nextRun: Run = {
    ...run,
    board: outcome.compacted,
    active,
    next: [run.next[1], replacement.piece],
    bag: replacement.bag,
    rngState: replacement.rngState,
    holdUsed: false,
    score: outcome.score,
    lines: outcome.lines,
    combo: outcome.combo,
    phase,
    gravityMsUsed: 0,
    lockMsUsed: 0,
    lockResets: 0,
  };
  return { kind: 'live', run: nextRun, events };
}

function withGroundedUpdate(run: Run, nextActive: Piece, didMoveOrRotate: boolean): Run {
  const wasGrounded = run.phase.kind === 'LOCK_DELAY';
  let lockMsUsed = run.lockMsUsed;
  let lockResets = run.lockResets;
  if (wasGrounded && didMoveOrRotate && lockResets < MAX_LOCK_RESETS) {
    lockMsUsed = 0;
    lockResets += 1;
  }
  const nowGrounded = isGrounded(run.board, nextActive);
  const phase: Phase = nowGrounded ? { kind: 'LOCK_DELAY' } : { kind: 'FALLING' };
  const gravityMsUsed = !nowGrounded && wasGrounded ? 0 : run.gravityMsUsed;
  return { ...run, active: nextActive, phase, lockMsUsed, lockResets, gravityMsUsed };
}

function applyHorizontal(run: Run, dx: -1 | 1, events: DomainEvent[]): Run {
  const nx = run.active.x + dx;
  if (!canPlace(run.board, run.active.id, run.active.rotation, nx, run.active.y)) {
    return run;
  }
  events.push({ type: 'MOVED' });
  return withGroundedUpdate(run, { ...run.active, x: nx }, true);
}

function applyRotate(run: Run, dir: 1 | -1, events: DomainEvent[]): Run {
  const rotated = tryRotate(run.board, run.active, dir);
  if (!rotated) return run;
  events.push({ type: 'ROTATED' });
  return withGroundedUpdate(run, rotated, true);
}

function applySoftStep(run: Run, events: DomainEvent[]): Run {
  const ny = run.active.y + 1;
  if (!canPlace(run.board, run.active.id, run.active.rotation, run.active.x, ny)) {
    return run;
  }
  events.push({ type: 'DROPPED', cells: 1, hard: false });
  const nextActive: Piece = { ...run.active, y: ny };
  return {
    ...run,
    active: nextActive,
    score: addScoreSaturated(run.score, 1),
    gravityMsUsed: 0,
    phase: phaseForPiece(run.board, nextActive),
  };
}

function applyHardDrop(run: Run, events: DomainEvent[]): Transition {
  const dist = landingDistance(run.board, run.active);
  const movedActive: Piece = { ...run.active, y: run.active.y + dist };
  const score = addScoreSaturated(run.score, dist * 2);
  if (dist > 0) {
    events.push({ type: 'DROPPED', cells: dist, hard: true });
  }
  return applyLock({ ...run, active: movedActive, score }, events);
}

function resolveHoldSource(run: Run): Readonly<{
  spawnedId: PieceId;
  next: readonly [PieceId, PieceId];
  bag: readonly PieceId[];
  rngState: number;
}> {
  if (run.hold !== null) {
    return { spawnedId: run.hold, next: run.next, bag: run.bag, rngState: run.rngState };
  }
  const drawn = drawPiece(run.bag, run.rngState);
  return {
    spawnedId: run.next[0],
    next: [run.next[1], drawn.piece],
    bag: drawn.bag,
    rngState: drawn.rngState,
  };
}

function applyHold(run: Run, events: DomainEvent[]): Transition {
  if (run.holdUsed) {
    return { kind: 'live', run, events };
  }
  const src = resolveHoldSource(run);
  const active = spawnPiece(src.spawnedId, run.active.token + 1);
  if (!canPlace(run.board, active.id, active.rotation, active.x, active.y)) {
    return buildEndTransition(run, run.board, run.score, run.lines, 'SPAWN_BLOCKED', events);
  }
  events.push({ type: 'HELD' });
  const nextRun: Run = {
    ...run,
    active,
    next: src.next,
    bag: src.bag,
    rngState: src.rngState,
    hold: run.active.id,
    holdUsed: true,
    phase: phaseForPiece(run.board, active),
    gravityMsUsed: 0,
    lockMsUsed: 0,
    lockResets: 0,
  };
  return { kind: 'live', run: nextRun, events };
}

function applyAction(run: Run, action: Action, events: DomainEvent[]): Transition {
  if (run.phase.kind === 'CLEAR_ANIMATION') {
    return { kind: 'live', run, events };
  }
  switch (action) {
    case 'LEFT':
      return { kind: 'live', run: applyHorizontal(run, -1, events), events };
    case 'RIGHT':
      return { kind: 'live', run: applyHorizontal(run, 1, events), events };
    case 'ROTATE_CW':
      return { kind: 'live', run: applyRotate(run, 1, events), events };
    case 'ROTATE_CCW':
      return { kind: 'live', run: applyRotate(run, -1, events), events };
    case 'SOFT_STEP':
      return { kind: 'live', run: applySoftStep(run, events), events };
    case 'HARD_DROP':
      return applyHardDrop(run, events);
    case 'HOLD':
      return applyHold(run, events);
  }
}

function advanceOneMs(run: Run, hasSoftStepNow: boolean, events: DomainEvent[]): Transition {
  const elapsedRun: Run = { ...run, activeElapsedMs: run.activeElapsedMs + 1 };
  if (elapsedRun.phase.kind === 'CLEAR_ANIMATION') {
    const remainingMs = elapsedRun.phase.remainingMs - 1;
    if (remainingMs <= 0) {
      return { kind: 'live', run: { ...elapsedRun, phase: phaseForPiece(elapsedRun.board, elapsedRun.active) }, events };
    }
    return { kind: 'live', run: { ...elapsedRun, phase: { ...elapsedRun.phase, remainingMs } }, events };
  }
  if (elapsedRun.phase.kind === 'LOCK_DELAY') {
    const lockMsUsed = elapsedRun.lockMsUsed + 1;
    const limit = DIFFICULTY_CONFIG[elapsedRun.difficulty].lockDelayMs;
    if (lockMsUsed >= limit) {
      return applyLock({ ...elapsedRun, lockMsUsed }, events);
    }
    return { kind: 'live', run: { ...elapsedRun, lockMsUsed }, events };
  }
  return advanceGravityOneMs(elapsedRun, hasSoftStepNow, events);
}

function advanceGravityOneMs(run: Run, hasSoftStepNow: boolean, events: DomainEvent[]): Transition {
  const gravityMsUsed = run.gravityMsUsed + 1;
  const interval = computeGravityMs(run.difficulty, computeLevel(run.lines));
  if (gravityMsUsed < interval) {
    return { kind: 'live', run: { ...run, gravityMsUsed }, events };
  }
  if (hasSoftStepNow) {
    return { kind: 'live', run: { ...run, gravityMsUsed: 0 }, events };
  }
  const ny = run.active.y + 1;
  if (!canPlace(run.board, run.active.id, run.active.rotation, run.active.x, ny)) {
    return { kind: 'live', run: { ...run, gravityMsUsed: 0, phase: { kind: 'LOCK_DELAY' } }, events };
  }
  const nextActive: Piece = { ...run.active, y: ny };
  return {
    kind: 'live',
    run: { ...run, active: nextActive, gravityMsUsed: 0, phase: phaseForPiece(run.board, nextActive) },
    events,
  };
}

function actionPriority(action: Action): number {
  if (action === 'SOFT_STEP') return 0;
  if (action === 'LEFT' || action === 'RIGHT') return 1;
  return 2;
}

function sortCommands(commands: readonly GameCommand[]): GameCommand[] {
  return [...commands].sort((a, b) => {
    if (a.atMs !== b.atMs) return a.atMs - b.atMs;
    const prioDiff = actionPriority(a.action) - actionPriority(b.action);
    return prioDiff !== 0 ? prioDiff : a.seq - b.seq;
  });
}

function hasMatchingSoftStep(commands: readonly GameCommand[], idx: number, run: Run, t: number): boolean {
  for (let i = idx; i < commands.length; i++) {
    const c = commands[i];
    if (!c || c.atMs > t) break;
    if (c.action === 'SOFT_STEP' && c.runId === run.runId && c.pieceToken === run.active.token) {
      return true;
    }
  }
  return false;
}

function processCommandsAt(
  current: Run,
  ordered: readonly GameCommand[],
  startIdx: number,
  t: number,
  events: DomainEvent[],
): { transition: Transition; nextIdx: number } {
  let run = current;
  let idx = startIdx;
  while (idx < ordered.length) {
    const c = ordered[idx];
    if (!c || c.atMs > t) break;
    idx += 1;
    if (c.runId !== run.runId || c.pieceToken !== run.active.token) continue;
    const res = applyAction(run, c.action, events);
    if (res.kind === 'ended') {
      return { transition: res, nextIdx: idx };
    }
    run = res.run;
  }
  return { transition: { kind: 'live', run, events }, nextIdx: idx };
}

export function step(run: Run, deltaMs: number, commands: readonly GameCommand[]): Transition {
  const safeDelta = Math.max(0, Math.floor(deltaMs));
  const ordered = sortCommands(commands);
  const events: DomainEvent[] = [];
  let current = run;
  let cmdIdx = 0;

  const initial = processCommandsAt(current, ordered, cmdIdx, 0, events);
  if (initial.transition.kind === 'ended') return initial.transition;
  current = initial.transition.run;
  cmdIdx = initial.nextIdx;

  for (let t = 1; t <= safeDelta; t++) {
    const softNow = hasMatchingSoftStep(ordered, cmdIdx, current, t);
    const ticked = advanceOneMs(current, softNow, events);
    if (ticked.kind === 'ended') return ticked;
    current = ticked.run;

    const processed = processCommandsAt(current, ordered, cmdIdx, t, events);
    if (processed.transition.kind === 'ended') return processed.transition;
    current = processed.transition.run;
    cmdIdx = processed.nextIdx;
  }

  return { kind: 'live', run: current, events };
}
