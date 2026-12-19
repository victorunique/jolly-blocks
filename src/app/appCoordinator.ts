import type { Difficulty, Final, Run } from '../game/model.ts';
import { AudioMixer } from '../audio/mixer.ts';
import { PwaCoordinator, type PwaState } from '../pwa/register.ts';
import { GameController } from '../runtime/controller.ts';
import { MemoryRepository } from '../storage/memory.ts';
import { createRunRepository } from '../storage/repository.ts';
import {
  DEFAULT_PREFERENCES,
  type Guard,
  type Preferences,
  type RunRepository,
  type SessionRecord,
  type Writer,
} from '../storage/types.ts';
import { GAME_COPY, HOME_COPY, PAUSE_COPY, SETTINGS_COPY } from '../content/en-GB.ts';
import { createRandomId, createRandomSeed, fetchPersonalBest } from './appSession.ts';

export type Screen = 'boot' | 'home' | 'game' | 'result' | 'leaderboard' | 'settings' | 'help' | 'about';

export type ConfirmState =
  | null
  | { readonly kind: 'replace'; readonly nickname: string; readonly difficulty: Difficulty }
  | { readonly kind: 'restart' }
  | { readonly kind: 'discard' }
  | { readonly kind: 'reset' }
  | { readonly kind: 'leaveUnsaved'; readonly target: 'home' | 'playAgain' };

export interface AppViewState {
  readonly screen: Screen;
  readonly returnStack: readonly Screen[];
  readonly preferences: Preferences;
  readonly saved: SessionRecord | null;
  readonly corruptSaved: boolean;
  readonly incompatibleSaved: boolean;
  readonly memoryMode: boolean;
  readonly otherTabOwned: boolean;
  readonly starting: boolean;
  readonly savingExit: boolean;
  readonly pauseError: string | null;
  readonly statusMessage: string | null;
  readonly settingsError: string | null;
  readonly confirm: ConfirmState;
  readonly updateDismissed: boolean;
  readonly pwa: PwaState;
}

function createInitialViewState(pwa: PwaState): AppViewState {
  return {
    screen: 'boot',
    returnStack: [],
    preferences: DEFAULT_PREFERENCES,
    saved: null,
    corruptSaved: false,
    incompatibleSaved: false,
    memoryMode: true,
    otherTabOwned: false,
    starting: false,
    savingExit: false,
    pauseError: null,
    statusMessage: null,
    settingsError: null,
    confirm: null,
    updateDismissed: false,
    pwa,
  };
}

export class AppCoordinator {
  public readonly ownerId = createRandomId('tab');
  public readonly mixer = new AudioMixer();
  public readonly pwa = new PwaCoordinator();
  public readonly controller: GameController;
  public repo: RunRepository;

  private guard: Guard | null = null;
  private writer: Writer = { ownerId: null, epoch: 0, revision: 0, activeRunId: null };
  private pendingFinal: { readonly result: Final; readonly completedAt: string } | null = null;
  private readonly listeners = new Set<() => void>();
  private state: AppViewState;
  private stopPwa: (() => void) | null = null;
  private unsubPwa: (() => void) | null = null;
  private disposed = false;

  public constructor() {
    this.repo = new MemoryRepository(this.ownerId);
    this.state = createInitialViewState(this.pwa.getState());
    this.controller = new GameController({
      onEvents: (events) => { this.mixer.playEvents(events); },
      onCheckpoint: (run) => { void this.persistCheckpoint(run); },
      onFinalise: (result, completedAt) => { this.patch({ screen: 'result' }); void this.submitFinalise(result, completedAt); },
      onPause: () => { this.mixer.pauseAll(); },
      onResume: (run) => { this.mixer.startMusic(run.runId); },
      onHelpRequest: () => { this.pushScreen('help'); },
      onVisible: () => { void this.pwa.probeOfflineReady(); },
    });
  }

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  public getState = (): AppViewState => this.state;

  public init(): void {
    this.stopPwa = this.pwa.init();
    this.unsubPwa = this.pwa.subscribe((pwa) => { this.patch({ pwa }); });
    void createRunRepository(this.ownerId, () => { this.handleRemoteTakeover(); }).then(async ({ repo }) => {
      if (this.disposed) { repo.dispose(); return; }
      this.repo = repo;
      this.patch({ memoryMode: repo.mode === 'memory' });
      await this.refreshFromStorage(true);
    });
    window.addEventListener('pagehide', this.onPageHide);
  }

  public dispose(): void {
    this.disposed = true;
    window.removeEventListener('pagehide', this.onPageHide);
    this.unsubPwa?.();
    this.stopPwa?.();
    this.controller.dispose();
    this.mixer.dispose();
    this.repo.dispose();
  }

  public syncMotionAndVisuals(deviceReduced: boolean): void {
    const reduced = this.state.preferences.reducedMotion || deviceReduced;
    document.documentElement.dataset['reducedMotion'] = reduced ? 'true' : 'false';
    this.controller.setRenderOptions({ ghostEnabled: this.state.preferences.ghostEnabled, reducedMotion: reduced });
    const p = this.state.preferences;
    this.mixer.updateSettings({ musicEnabled: p.musicEnabled, musicVolume: p.musicVolume, sfxEnabled: p.sfxEnabled, sfxVolume: p.sfxVolume });
  }

  public pushScreen(next: Screen): void {
    this.patch({ returnStack: [...this.state.returnStack, this.state.screen], screen: next });
  }

  public popScreen(): void {
    const stack = this.state.returnStack;
    const prev = stack[stack.length - 1] ?? 'home';
    this.patch({ screen: prev, returnStack: stack.slice(0, -1) });
  }

  public setNicknameDraft(nickname: string): void {
    this.patch({ preferences: { ...this.state.preferences, nickname } });
  }

  public updatePreferences(patch: Partial<Preferences>): void {
    if (patch.musicEnabled || patch.sfxEnabled) this.mixer.unlockFromGesture();
    const next = { ...this.state.preferences, ...patch };
    this.patch({ preferences: next, settingsError: null });
    if (!this.guard) return;
    void this.repo.savePreferences(this.guard, next).then((res) => {
      if (res.ok) this.guard = res.value;
      else this.patch({ settingsError: SETTINGS_COPY.memorySaveNotice });
    });
  }

  public requestPlay(nickname: string, difficulty: Difficulty): void {
    if (this.state.saved) {
      this.patch({ confirm: { kind: 'replace', nickname, difficulty } });
      return;
    }
    void this.beginNewGame(nickname, difficulty, null);
  }

  public setConfirm(confirm: ConfirmState): void {
    this.patch({ confirm });
  }

  public dismissUpdate(): void {
    this.patch({ updateDismissed: true });
  }

  public async resumeSaved(): Promise<void> {
    const saved = this.state.saved;
    if (!saved) return;
    this.patch({ starting: true });
    this.mixer.unlockFromGesture();
    const freshSaved = await this.ensureGuardForResume(saved);
    if (!freshSaved) { this.patch({ starting: false }); return; }
    const best = await fetchPersonalBest(this.repo, freshSaved.run.nickname, freshSaved.run.difficulty);
    this.controller.resumeSaved(freshSaved.run, best);
    this.mixer.startMusic(freshSaved.run.runId);
    this.patch({ starting: false, screen: 'game' });
  }

  public async continueHere(): Promise<void> {
    const snap = await this.repo.readSnapshot();
    if (!snap.ok) return;
    const acq = await this.repo.acquire(snap.value.writer, true);
    if (!acq.ok) return;
    this.guard = acq.value.guard;
    this.patch({ saved: acq.value.saved, otherTabOwned: false, pauseError: null });
  }

  public async saveAndExit(): Promise<void> {
    const cur = this.controller.getCurrentRun();
    if (!cur) { this.patch({ screen: 'home' }); return; }
    this.patch({ savingExit: true, pauseError: null });
    const ok = await this.persistCheckpoint(cur);
    this.patch({ savingExit: false });
    if (!ok) { this.patch({ pauseError: PAUSE_COPY.saveError }); return; }
    this.controller.stopToIdle();
    this.patch({ screen: 'home' });
  }

  public retryFinalise(): void {
    if (!this.pendingFinal) return;
    this.controller.updateSaveState({ saveStatus: 'pending' });
    void this.submitFinalise(this.pendingFinal.result, this.pendingFinal.completedAt);
  }

  public leaveResult(target: 'home' | 'playAgain'): void {
    const hud = this.controller.store.getSnapshot();
    if (hud.saveStatus === 'failed') {
      this.patch({ confirm: { kind: 'leaveUnsaved', target } });
      return;
    }
    if (target === 'playAgain') {
      void this.beginNewGame(hud.nickname, hud.difficulty, null);
    } else {
      this.controller.stopToIdle();
      this.patch({ screen: 'home' });
    }
  }

  public async confirmActiveDialog(): Promise<void> {
    const active = this.state.confirm;
    this.patch({ confirm: null });
    if (!active) return;
    if (active.kind === 'replace') await this.beginNewGame(active.nickname, active.difficulty, this.state.saved?.run.runId ?? null);
    else if (active.kind === 'restart') await this.confirmRestart();
    else if (active.kind === 'discard') await this.confirmDiscard();
    else if (active.kind === 'reset') await this.confirmReset();
    else await this.confirmLeaveUnsaved(active.target);
  }

  private async confirmRestart(): Promise<void> {
    const cur = this.controller.getCurrentRun();
    if (cur) await this.beginNewGame(cur.nickname, cur.difficulty, cur.runId);
  }

  private async confirmDiscard(): Promise<void> {
    const cur = this.controller.getCurrentRun();
    if (cur && this.guard) {
      const res = await this.repo.discard(this.guard, cur.runId);
      if (res.ok) this.guard = res.value;
    }
    this.controller.stopToIdle();
    this.patch({ saved: null, screen: 'home' });
  }

  private async confirmReset(): Promise<void> {
    if (!this.guard) return;
    const res = await this.repo.reset(this.guard);
    if (!res.ok) { this.patch({ settingsError: SETTINGS_COPY.resetError }); return; }
    this.guard = { ownerId: this.repo.ownerId, epoch: res.value.epoch, revision: res.value.revision };
    this.patch({
      preferences: DEFAULT_PREFERENCES,
      saved: null,
      corruptSaved: false,
      incompatibleSaved: false,
      statusMessage: SETTINGS_COPY.resetDone,
      returnStack: [],
      screen: 'home',
    });
  }

  private async confirmLeaveUnsaved(target: 'home' | 'playAgain'): Promise<void> {
    this.pendingFinal = null;
    const hud = this.controller.store.getSnapshot();
    if (target === 'playAgain') {
      await this.beginNewGame(hud.nickname, hud.difficulty, this.state.saved?.run.runId ?? null);
      return;
    }
    this.controller.stopToIdle();
    await this.refreshFromStorage(false);
    this.patch({ screen: 'home' });
  }

  private async beginNewGame(nickname: string, difficulty: Difficulty, replaceRunId: string | null): Promise<void> {
    this.patch({ starting: true, statusMessage: null, pauseError: null });
    this.mixer.unlockFromGesture();
    await this.ensureGuardForWrite();
    const nextPrefs: Preferences = { ...this.state.preferences, nickname, difficulty };
    this.patch({ preferences: nextPrefs });
    if (this.guard) {
      const pRes = await this.repo.savePreferences(this.guard, nextPrefs);
      if (pRes.ok) this.guard = pRes.value;
    }
    const best = await fetchPersonalBest(this.repo, nickname, difficulty);
    const run = this.controller.startNew(createRandomId('run'), nickname, difficulty, createRandomSeed(), best);
    const ok = await this.commitNewRun(replaceRunId, run);
    if (!ok) return;
    this.mixer.startMusic(run.runId);
    this.patch({ starting: false, screen: 'game' });
  }

  private async commitNewRun(replaceRunId: string | null, run: Run): Promise<boolean> {
    if (!this.guard) return true;
    const begun = await this.repo.begin(this.guard, replaceRunId, run);
    if (begun.ok) {
      this.guard = begun.value;
      this.patch({ saved: { schemaVersion: 1, rulesVersion: 1, revision: begun.value.revision, epoch: begun.value.epoch, savedAt: new Date().toISOString(), run } });
      return true;
    }
    if (begun.code === 'CONFLICT') {
      this.controller.stopToIdle();
      this.patch({ starting: false, statusMessage: HOME_COPY.savedChanged });
      await this.refreshFromStorage(false);
      return false;
    }
    return true;
  }

  private async ensureGuardForWrite(): Promise<void> {
    if (this.guard) return;
    const acq = await this.repo.acquire(this.writer, true);
    if (acq.ok) {
      this.guard = acq.value.guard;
      this.patch({ otherTabOwned: false });
    }
  }

  private async ensureGuardForResume(saved: SessionRecord): Promise<SessionRecord | null> {
    if (this.guard) return saved;
    const acq = await this.repo.acquire(this.writer, true);
    if (!acq.ok || !acq.value.saved) {
      await this.refreshFromStorage(false);
      return null;
    }
    this.guard = acq.value.guard;
    this.patch({ saved: acq.value.saved, otherTabOwned: false });
    return acq.value.saved;
  }

  private async persistCheckpoint(run: Run): Promise<boolean> {
    if (!this.guard) return false;
    const res = await this.repo.checkpoint(this.guard, run);
    if (!res.ok) {
      if (res.code === 'STALE_WRITER') this.patch({ otherTabOwned: true, pauseError: GAME_COPY.movedToOtherTab });
      return false;
    }
    this.guard = res.value;
    this.patch({ saved: { schemaVersion: 1, rulesVersion: 1, revision: res.value.revision, epoch: res.value.epoch, savedAt: new Date().toISOString(), run } });
    return true;
  }

  private async submitFinalise(result: Final, completedAt: string): Promise<void> {
    this.pendingFinal = { result, completedAt };
    if (!this.guard) { this.controller.updateSaveState({ saveStatus: 'failed' }); return; }
    const outcome = await this.repo.finalise(this.guard, result, completedAt);
    if (!outcome.ok) { this.controller.updateSaveState({ saveStatus: 'failed' }); return; }
    this.guard = outcome.value.guard;
    this.pendingFinal = null;
    this.patch({ saved: null });
    if (outcome.value.newBest) this.mixer.playSfx('newBest');
    const prevBest = this.controller.store.getSnapshot().bestScore;
    this.controller.updateSaveState({
      saveStatus: this.repo.mode === 'memory' ? 'memory' : 'saved',
      retainedInTop100: outcome.value.retained,
      isNewBest: outcome.value.newBest,
      bestScore: outcome.value.newBest ? result.score : prevBest,
    });
  }

  private async refreshFromStorage(attemptAcquire: boolean): Promise<void> {
    const snap = await this.repo.readSnapshot();
    if (!snap.ok) { this.patch({ screen: 'home' }); return; }
    this.writer = snap.value.writer;
    const ownedByOther = snap.value.writer.ownerId !== null && snap.value.writer.ownerId !== this.repo.ownerId;
    this.patch({
      preferences: snap.value.preferences,
      saved: snap.value.saved,
      corruptSaved: snap.value.corruptSaved,
      incompatibleSaved: snap.value.incompatibleSaved,
      otherTabOwned: ownedByOther,
      screen: this.state.screen === 'boot' ? 'home' : this.state.screen,
    });
    if (attemptAcquire && !ownedByOther) {
      const acq = await this.repo.acquire(snap.value.writer, false);
      if (acq.ok) {
        this.guard = acq.value.guard;
        this.patch({ saved: acq.value.saved, otherTabOwned: false });
      }
    }
  }

  private handleRemoteTakeover(): void {
    this.guard = null;
    this.controller.pause();
    this.patch({ otherTabOwned: true, pauseError: GAME_COPY.movedToOtherTab });
  }

  private readonly onPageHide = (): void => {
    if (this.guard) void this.repo.releaseOwnership(this.guard);
  };

  private patch(update: Partial<AppViewState>): void {
    this.state = { ...this.state, ...update };
    for (const listener of this.listeners) listener();
  }
}
