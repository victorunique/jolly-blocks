import type { Action, Difficulty, DomainEvent, Final, GameCommand, Run } from '../game/model.ts';
import { createRun, step } from '../game/engine.ts';
import { computeLevel, computeSoftDropMs } from '../game/scoring.ts';
import { KeyboardAdapter } from '../input/keyboard.ts';
import { RepeatController, type HorizontalDirection } from '../input/repeat.ts';
import { BoardRenderer, type RenderOptions } from '../rendering/canvas.ts';
import { LogicalClock } from './clock.ts';
import { attachLifecycleListeners } from './lifecycle.ts';
import {
  INITIAL_HUD_SNAPSHOT,
  UiStore,
  deriveHudFromRun,
  type BannerNotice,
  type HudSnapshot,
} from './uiStore.ts';
import { GAME_COPY } from '../content/en-GB.ts';

export interface ControllerHooks {
  readonly onEvents?: (events: readonly DomainEvent[], run: Run | null) => void;
  readonly onCheckpoint?: (run: Run, immediate: boolean) => void;
  readonly onFinalise?: (result: Final, completedAt: string) => void;
  readonly onPause?: (run: Run) => void;
  readonly onResume?: (run: Run) => void;
  readonly onHelpRequest?: () => void;
  readonly onVisible?: () => void;
}

export class GameController {
  public readonly store = new UiStore();
  private readonly clock = new LogicalClock();
  private readonly repeat = new RepeatController();
  private readonly keyboard: KeyboardAdapter;
  private readonly abort = new AbortController();
  private readonly hooks: ControllerHooks;

  private run: Run | null = null;
  private status: 'idle' | 'playing' | 'paused' | 'ended' = 'idle';
  private renderer: BoardRenderer | null = null;
  private renderOptions: RenderOptions = { ghostEnabled: true, reducedMotion: false };
  private rafId: number | null = null;
  private pendingCommands: GameCommand[] = [];
  private seq = 0;
  private dirty = true;
  private lastCheckpointMs = 0;
  private dirtySinceCheckpoint = false;
  private bannerId = 0;
  private bannerTimer: number | null = null;

  public constructor(hooks: ControllerHooks = {}) {
    this.hooks = hooks;
    this.keyboard = new KeyboardAdapter({
      isPlaying: () => this.status === 'playing',
      isPausedOverlay: () => this.status === 'paused',
      onHorizontalDown: (dir) => { this.pressHorizontal(dir); },
      onHorizontalUp: (dir) => { this.releaseHorizontal(dir); },
      onSoftDropDown: () => { this.pressSoftDrop(); },
      onSoftDropUp: () => { this.releaseSoftDrop(); },
      onAction: (action) => { this.dispatchAction(action); },
      onPauseToggle: () => { this.togglePause(); },
      onHelp: () => {
        if (this.status === 'playing') this.pause();
        this.hooks.onHelpRequest?.();
      },
    });
    window.addEventListener('keydown', this.keyboard.handleKeyDown, { signal: this.abort.signal });
    window.addEventListener('keyup', this.keyboard.handleKeyUp, { signal: this.abort.signal });
    attachLifecycleListeners(
      {
        onInterruptPause: () => { if (this.status === 'playing') this.pause(); },
        onPageHide: () => { if (this.run && this.status !== 'ended') this.hooks.onCheckpoint?.(this.run, true); },
        onVisible: () => { this.hooks.onVisible?.(); },
      },
      this.abort.signal,
    );
  }

  public attachCanvas(canvas: HTMLCanvasElement | null): void {
    this.renderer = canvas ? new BoardRenderer(canvas) : null;
    this.dirty = true;
    this.renderIfDirty();
  }

  public resizeBoard(width: number, height: number, dpr: number): number {
    if (!this.renderer) return 24;
    const geom = this.renderer.resize(width, height, dpr);
    this.dirty = true;
    this.renderIfDirty();
    return geom.cellSize;
  }

  public setRenderOptions(options: RenderOptions): void {
    this.renderOptions = options;
    this.dirty = true;
    this.renderIfDirty();
  }

  public setBestScore(bestScore: number | null): void {
    const snap = this.store.getSnapshot();
    if (snap.bestScore !== bestScore) {
      this.store.update({ ...snap, bestScore });
    }
  }

  public getCurrentRun(): Run | null {
    return this.run;
  }

  public getCurrentToken(): number {
    return this.run?.active.token ?? 0;
  }

  public startNew(runId: string, nickname: string, difficulty: Difficulty, seed: number, bestScore: number | null): Run {
    const run = createRun({ runId, nickname, difficulty, seed });
    this.loadRun(run, bestScore, true);
    return run;
  }

  public resumeSaved(run: Run, bestScore: number | null): void {
    this.loadRun(run, bestScore, false);
  }

  public pause(): void {
    if (this.status !== 'playing' || !this.run) return;
    this.status = 'paused';
    this.clock.pause();
    this.stopLoop();
    this.clearInputs();
    this.syncHud();
    this.hooks.onPause?.(this.run);
    this.hooks.onCheckpoint?.(this.run, true);
  }

  public resume(): void {
    if (this.status !== 'paused' || !this.run) return;
    this.status = 'playing';
    this.clearInputs();
    this.clock.start(performance.now());
    this.syncHud();
    this.hooks.onResume?.(this.run);
    this.startLoop();
  }

  public stopToIdle(): void {
    this.stopLoop();
    this.clock.reset();
    this.clearInputs();
    this.clearBanner();
    this.run = null;
    this.status = 'idle';
    this.store.update(INITIAL_HUD_SNAPSHOT);
  }

  public pressHorizontal(dir: HorizontalDirection): void {
    if (this.status !== 'playing' || !this.run) return;
    this.repeat.pressHorizontal(dir, this.run.active.token);
    this.dispatchAction(dir);
  }

  public releaseHorizontal(dir: HorizontalDirection): void {
    this.repeat.releaseHorizontal(dir);
  }

  public pressSoftDrop(): void {
    if (this.status !== 'playing' || !this.run) return;
    this.repeat.pressSoftDrop(this.run.active.token);
    this.dispatchAction('SOFT_STEP');
  }

  public releaseSoftDrop(): void {
    this.repeat.releaseSoftDrop();
  }

  public dispatchAction(action: Action): void {
    if (this.status !== 'playing' || !this.run) return;
    this.seq += 1;
    this.pendingCommands.push({
      runId: this.run.runId,
      pieceToken: this.run.active.token,
      atMs: 0,
      seq: this.seq,
      action,
    });
    this.processStep(0);
  }

  public updateSaveState(patch: Partial<Pick<HudSnapshot, 'saveStatus' | 'retainedInTop100' | 'isNewBest' | 'previousBest' | 'saveError' | 'bestScore'>>): void {
    this.store.update({ ...this.store.getSnapshot(), ...patch });
  }

  public dispose(): void {
    this.stopLoop();
    this.clearBanner();
    this.clearInputs();
    this.abort.abort();
    this.renderer = null;
  }

  private loadRun(run: Run, bestScore: number | null, emitCheckpoint: boolean): void {
    this.stopLoop();
    this.clearBanner();
    this.clearInputs();
    this.run = run;
    this.status = 'playing';
    this.dirty = true;
    this.lastCheckpointMs = performance.now();
    this.dirtySinceCheckpoint = false;
    this.store.update({
      ...deriveHudFromRun(INITIAL_HUD_SNAPSHOT, run, 'playing'),
      bestScore,
    });
    this.clock.reset();
    this.clock.start(performance.now());
    if (emitCheckpoint) {
      this.hooks.onCheckpoint?.(run, true);
    }
    this.renderIfDirty();
    this.startLoop();
  }

  private togglePause(): void {
    if (this.status === 'playing') this.pause();
    else if (this.status === 'paused') this.resume();
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    const tick = (now: number): void => {
      this.rafId = null;
      if (this.status !== 'playing') return;
      const deltaMs = this.clock.sample(now);
      this.enqueueRepeats(deltaMs);
      this.processStep(deltaMs);
      this.maybePeriodicCheckpoint(now);
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private enqueueRepeats(deltaMs: number): void {
    if (!this.run || deltaMs <= 0) return;
    const token = this.run.active.token;
    for (const dir of this.repeat.advanceHorizontal(deltaMs, token)) {
      this.seq += 1;
      this.pendingCommands.push({ runId: this.run.runId, pieceToken: token, atMs: deltaMs, seq: this.seq, action: dir });
    }
    const softMs = computeSoftDropMs(this.run.difficulty, computeLevel(this.run.lines));
    const softSteps = this.repeat.advanceSoftDrop(deltaMs, softMs, token);
    for (let i = 0; i < softSteps; i++) {
      this.seq += 1;
      this.pendingCommands.push({ runId: this.run.runId, pieceToken: token, atMs: deltaMs, seq: this.seq, action: 'SOFT_STEP' });
    }
  }

  private processStep(deltaMs: number): void {
    if (!this.run || this.status !== 'playing') return;
    const cmds = this.pendingCommands;
    this.pendingCommands = [];
    const prevRun = this.run;
    const result = step(prevRun, deltaMs, cmds);
    if (result.kind === 'ended') {
      this.handleEnded(result.result, result.events);
      return;
    }
    this.applyLiveTransition(prevRun, result.run, result.events);
  }

  private applyLiveTransition(prevRun: Run, nextRun: Run, events: readonly DomainEvent[]): void {
    this.run = nextRun;
    if (nextRun.active.token !== prevRun.active.token) {
      this.repeat.cancelForPieceChange();
    }
    if (
      nextRun.active !== prevRun.active ||
      nextRun.board !== prevRun.board ||
      nextRun.phase !== prevRun.phase
    ) {
      this.dirty = true;
      this.dirtySinceCheckpoint = true;
    }
    this.handleEvents(events, nextRun);
    this.syncHud();
    this.renderIfDirty();
  }

  private handleEnded(finalResult: Final, events: readonly DomainEvent[]): void {
    this.status = 'ended';
    this.stopLoop();
    this.clock.pause();
    this.clearInputs();
    this.hooks.onEvents?.(events, null);
    const snap = this.store.getSnapshot();
    this.store.update({
      ...snap,
      status: 'ended',
      score: finalResult.score,
      lines: finalResult.lines,
      level: computeLevel(finalResult.lines),
      finalResult,
      saveStatus: 'pending',
      previousBest: snap.bestScore,
      isNewBest: false,
      retainedInTop100: false,
      saveError: null,
    });
    this.hooks.onFinalise?.(finalResult, new Date().toISOString());
  }

  private handleEvents(events: readonly DomainEvent[], run: Run): void {
    if (events.length === 0) return;
    this.hooks.onEvents?.(events, run);
    const immediateSave = events.some((e) => e.type === 'LOCKED' || e.type === 'HELD');
    if (immediateSave) {
      this.lastCheckpointMs = performance.now();
      this.dirtySinceCheckpoint = false;
      this.hooks.onCheckpoint?.(run, true);
    }
    const notice = buildBannerNotice(events, computeLevel(run.lines));
    if (notice) this.showBanner(notice);
  }

  private maybePeriodicCheckpoint(now: number): void {
    if (!this.run || !this.dirtySinceCheckpoint) return;
    if (now - this.lastCheckpointMs >= 1000) {
      this.lastCheckpointMs = now;
      this.dirtySinceCheckpoint = false;
      this.hooks.onCheckpoint?.(this.run, false);
    }
  }

  private showBanner(text: string): void {
    this.clearBanner();
    this.bannerId += 1;
    const banner: BannerNotice = { id: this.bannerId, text };
    this.store.update({ ...this.store.getSnapshot(), banner });
    this.bannerTimer = window.setTimeout(() => {
      const snap = this.store.getSnapshot();
      if (snap.banner?.id === banner.id) {
        this.store.update({ ...snap, banner: null });
      }
    }, 1100);
  }

  private clearBanner(): void {
    if (this.bannerTimer !== null) {
      window.clearTimeout(this.bannerTimer);
      this.bannerTimer = null;
    }
  }

  private clearInputs(): void {
    this.pendingCommands = [];
    this.repeat.clearAll();
    this.keyboard.reset();
  }

  private syncHud(): void {
    if (!this.run || (this.status !== 'playing' && this.status !== 'paused')) return;
    this.store.update(deriveHudFromRun(this.store.getSnapshot(), this.run, this.status));
  }

  private renderIfDirty(): void {
    if (!this.dirty || !this.renderer || !this.run) return;
    this.dirty = false;
    this.renderer.render(this.run, this.renderOptions);
  }
}

function buildBannerNotice(events: readonly DomainEvent[], level: number): string | null {
  const parts: string[] = [];
  for (const e of events) {
    if (e.type === 'CLEARED') {
      if (e.allClear) parts.push(GAME_COPY.allClear);
      if (e.combo >= 2) parts.push(GAME_COPY.combo(e.combo));
    } else if (e.type === 'LEVEL_UP') {
      parts.push(GAME_COPY.levelBanner(level));
    }
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}
