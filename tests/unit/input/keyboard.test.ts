import { describe, expect, it, vi } from 'vitest';
import { KeyboardAdapter } from '../../../src/input/keyboard.ts';

describe('KeyboardAdapter mapping, standalone Shift, and input isolation (AC13, AC21)', () => {
  it('maps gameplay keys, ignores OS repeat, and triggers HOLD only on standalone Shift', () => {
    const onHorizontalDown = vi.fn();
    const onHorizontalUp = vi.fn();
    const onSoftDropDown = vi.fn();
    const onSoftDropUp = vi.fn();
    const onAction = vi.fn();
    const onPauseToggle = vi.fn();
    const onHelp = vi.fn();

    const kb = new KeyboardAdapter({
      isPlaying: () => true,
      isPausedOverlay: () => false,
      onHorizontalDown,
      onHorizontalUp,
      onSoftDropDown,
      onSoftDropUp,
      onAction,
      onPauseToggle,
      onHelp,
    });

    kb.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    kb.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowLeft', repeat: true }));
    expect(onHorizontalDown).toHaveBeenCalledTimes(1);
    expect(onHorizontalDown).toHaveBeenCalledWith('LEFT');

    kb.handleKeyUp(new KeyboardEvent('keyup', { key: 'ArrowLeft' }));
    expect(onHorizontalUp).toHaveBeenCalledWith('LEFT');

    kb.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    kb.handleKeyUp(new KeyboardEvent('keyup', { key: 'ArrowRight' }));
    expect(onHorizontalDown).toHaveBeenCalledWith('RIGHT');
    expect(onHorizontalUp).toHaveBeenCalledWith('RIGHT');

    kb.handleKeyDown(new KeyboardEvent('keydown', { key: 's' }));
    kb.handleKeyUp(new KeyboardEvent('keyup', { key: 's' }));
    expect(onSoftDropDown).toHaveBeenCalledTimes(1);
    expect(onSoftDropUp).toHaveBeenCalledTimes(1);

    kb.handleKeyDown(new KeyboardEvent('keydown', { key: 'x' }));
    kb.handleKeyDown(new KeyboardEvent('keydown', { key: 'z' }));
    kb.handleKeyDown(new KeyboardEvent('keydown', { key: 'c' }));
    kb.handleKeyDown(new KeyboardEvent('keydown', { key: ' ' }));
    expect(onAction.mock.calls.map((c) => c[0] as string)).toEqual(['ROTATE_CW', 'ROTATE_CCW', 'HOLD', 'HARD_DROP']);

    // Standalone Shift press + release triggers HOLD
    kb.handleKeyDown(new KeyboardEvent('keydown', { key: 'Shift' }));
    kb.handleKeyUp(new KeyboardEvent('keyup', { key: 'Shift' }));
    expect(onAction).toHaveBeenLastCalledWith('HOLD');

    // Shift + key combo does NOT trigger HOLD
    onAction.mockClear();
    kb.handleKeyDown(new KeyboardEvent('keydown', { key: 'Shift' }));
    kb.handleKeyDown(new KeyboardEvent('keydown', { key: 'A' }));
    kb.handleKeyUp(new KeyboardEvent('keyup', { key: 'Shift' }));
    expect(onAction).not.toHaveBeenCalledWith('HOLD');

    kb.handleKeyDown(new KeyboardEvent('keydown', { key: 'Escape' }));
    kb.handleKeyDown(new KeyboardEvent('keydown', { key: 'h' }));
    expect(onPauseToggle).toHaveBeenCalledTimes(1);
    expect(onHelp).toHaveBeenCalledTimes(1);
  });

  it('ignores keys when focus is inside an input or Space is on a button', () => {
    const onAction = vi.fn();
    const kb = new KeyboardAdapter({
      isPlaying: () => true,
      isPausedOverlay: () => false,
      onHorizontalDown: vi.fn(),
      onHorizontalUp: vi.fn(),
      onSoftDropDown: vi.fn(),
      onSoftDropUp: vi.fn(),
      onAction,
      onPauseToggle: vi.fn(),
      onHelp: vi.fn(),
    });

    const input = document.createElement('input');
    const evInput = new KeyboardEvent('keydown', { key: ' ' });
    Object.defineProperty(evInput, 'target', { value: input });
    kb.handleKeyDown(evInput);

    const button = document.createElement('button');
    const evBtn = new KeyboardEvent('keydown', { key: ' ' });
    Object.defineProperty(evBtn, 'target', { value: button });
    kb.handleKeyDown(evBtn);

    expect(onAction).not.toHaveBeenCalled();
  });
});
