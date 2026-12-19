import { describe, expect, it, vi } from 'vitest';
import { GameController } from '../../../src/runtime/controller.ts';
import { LogicalClock } from '../../../src/runtime/clock.ts';

describe('GameController, UiStore, and lifecycle integration (AC11, AC38)', () => {
  it('starts a run, processes actions, pauses on blur/visibility, resumes, and stops cleanly', () => {
    const onCheckpoint = vi.fn();
    const onPause = vi.fn();
    const onResume = vi.fn();
    const onEvents = vi.fn();
    const onFinalise = vi.fn();

    const ctrl = new GameController({ onCheckpoint, onPause, onResume, onEvents, onFinalise });
    const listener = vi.fn();
    const unsub = ctrl.store.subscribe(listener);

    const run = ctrl.startNew('run-ctrl-1', 'Alex', 'Normal', 1, 500);
    expect(ctrl.getCurrentRun()?.runId).toBe('run-ctrl-1');
    expect(ctrl.getCurrentToken()).toBe(1);
    expect(ctrl.store.getSnapshot().bestScore).toBe(500);
    expect(onCheckpoint).toHaveBeenCalledWith(run, true);

    ctrl.pressHorizontal('LEFT');
    ctrl.releaseHorizontal('LEFT');
    ctrl.pressSoftDrop();
    ctrl.releaseSoftDrop();
    ctrl.dispatchAction('ROTATE_CW');
    ctrl.dispatchAction('HOLD');
    expect(ctrl.getCurrentToken()).toBe(2);

    // Window blur auto-pauses
    window.dispatchEvent(new Event('blur'));
    expect(ctrl.store.getSnapshot().status).toBe('paused');
    expect(onPause).toHaveBeenCalledTimes(1);

    ctrl.resume();
    expect(ctrl.store.getSnapshot().status).toBe('playing');
    expect(onResume).toHaveBeenCalledTimes(1);

    ctrl.setBestScore(1200);
    expect(ctrl.store.getSnapshot().bestScore).toBe(1200);

    ctrl.updateSaveState({ saveStatus: 'saved', isNewBest: true });
    expect(ctrl.store.getSnapshot().isNewBest).toBe(true);

    // Top out via hard drops
    for (let i = 0; i < 25; i++) {
      if (ctrl.store.getSnapshot().status === 'ended') break;
      ctrl.dispatchAction('HARD_DROP');
    }
    expect(ctrl.store.getSnapshot().status).toBe('ended');
    expect(onFinalise).toHaveBeenCalledTimes(1);

    ctrl.stopToIdle();
    expect(ctrl.store.getSnapshot().status).toBe('idle');
    unsub();
    ctrl.dispose();
  });

  it('exercises LogicalClock reset and isRunning', () => {
    const clock = new LogicalClock();
    expect(clock.isRunning()).toBe(false);
    clock.start(100);
    expect(clock.isRunning()).toBe(true);
    clock.reset();
    expect(clock.isRunning()).toBe(false);
    expect(clock.sample(200)).toBe(0);
  });
});
