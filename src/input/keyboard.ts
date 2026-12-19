import type { Action } from '../game/model.ts';
import type { HorizontalDirection } from './repeat.ts';

export interface KeyboardCallbacks {
  readonly isPlaying: () => boolean;
  readonly isPausedOverlay: () => boolean;
  readonly onHorizontalDown: (dir: HorizontalDirection) => void;
  readonly onHorizontalUp: (dir: HorizontalDirection) => void;
  readonly onSoftDropDown: () => void;
  readonly onSoftDropUp: () => void;
  readonly onAction: (action: Action) => void;
  readonly onPauseToggle: () => void;
  readonly onHelp: () => void;
}

const HORIZ_MAP: Readonly<Record<string, HorizontalDirection>> = {
  ArrowLeft: 'LEFT',
  a: 'LEFT',
  A: 'LEFT',
  ArrowRight: 'RIGHT',
  d: 'RIGHT',
  D: 'RIGHT',
};

const ACTION_MAP: Readonly<Record<string, Action>> = {
  ArrowUp: 'ROTATE_CW',
  x: 'ROTATE_CW',
  X: 'ROTATE_CW',
  z: 'ROTATE_CCW',
  Z: 'ROTATE_CCW',
  c: 'HOLD',
  C: 'HOLD',
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function isInteractiveButton(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, [role="button"], a[href]') !== null;
}

function isSoftDropKey(key: string): boolean {
  return key === 'ArrowDown' || key === 's' || key === 'S';
}

export class KeyboardAdapter {
  private readonly callbacks: KeyboardCallbacks;
  private shiftPending = false;
  private shiftUsedInCombo = false;

  public constructor(callbacks: KeyboardCallbacks) {
    this.callbacks = callbacks;
  }

  public handleKeyDown = (event: KeyboardEvent): void => {
    if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) {
      if (this.shiftPending) this.shiftUsedInCombo = true;
      return;
    }
    if (isEditableTarget(event.target)) return;
    if (event.key === 'Shift') {
      this.onShiftDown(event.repeat);
      return;
    }
    if (this.shiftPending) this.shiftUsedInCombo = true;
    this.routeKeyDown(event);
  };

  public handleKeyUp = (event: KeyboardEvent): void => {
    if (event.key === 'Shift') {
      this.onShiftUp();
      return;
    }
    const dir = HORIZ_MAP[event.key];
    if (dir) this.callbacks.onHorizontalUp(dir);
    else if (isSoftDropKey(event.key)) this.callbacks.onSoftDropUp();
  };

  public reset(): void {
    this.shiftPending = false;
    this.shiftUsedInCombo = false;
  }

  private onShiftDown(repeat: boolean): void {
    if (!repeat && this.callbacks.isPlaying()) {
      this.shiftPending = true;
      this.shiftUsedInCombo = false;
    }
  }

  private onShiftUp(): void {
    const shouldHold = this.shiftPending && !this.shiftUsedInCombo && this.callbacks.isPlaying();
    this.shiftPending = false;
    this.shiftUsedInCombo = false;
    if (shouldHold) this.callbacks.onAction('HOLD');
  }

  private routeKeyDown(event: KeyboardEvent): void {
    if (event.repeat) return;
    if (this.tryGlobalGameKey(event)) return;
    if (this.callbacks.isPlaying()) this.dispatchGameKey(event);
  }

  private tryGlobalGameKey(event: KeyboardEvent): boolean {
    if (!this.callbacks.isPlaying() && !this.callbacks.isPausedOverlay()) return false;
    if (event.key === 'Escape' || event.key === 'p' || event.key === 'P') {
      event.preventDefault();
      this.callbacks.onPauseToggle();
      return true;
    }
    if (event.key === 'h' || event.key === 'H') {
      event.preventDefault();
      this.callbacks.onHelp();
      return true;
    }
    return false;
  }

  private dispatchGameKey(event: KeyboardEvent): void {
    const dir = HORIZ_MAP[event.key];
    if (dir) {
      event.preventDefault();
      this.callbacks.onHorizontalDown(dir);
      return;
    }
    if (isSoftDropKey(event.key)) {
      event.preventDefault();
      this.callbacks.onSoftDropDown();
      return;
    }
    const action = ACTION_MAP[event.key];
    if (action) {
      event.preventDefault();
      this.callbacks.onAction(action);
      return;
    }
    if (event.key === ' ' && !isInteractiveButton(event.target)) {
      event.preventDefault();
      this.callbacks.onAction('HARD_DROP');
    }
  }
}
