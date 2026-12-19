import { describe, expect, it } from 'vitest';
import { LogicalClock } from '../../../src/runtime/clock.ts';

describe('LogicalClock deterministic stepping and clamping', () => {
  it('produces identical logical time across 30, 60, and 120 Hz frames', () => {
    const runAtFps = (fps: number): number => {
      const clock = new LogicalClock();
      let total = 0;
      const dt = 1000 / fps;
      let now = 100;
      clock.start(now);
      for (let i = 0; i < fps; i++) {
        now += dt;
        total += clock.sample(now);
      }
      return total;
    };

    expect(runAtFps(30)).toBe(1000);
    expect(runAtFps(60)).toBe(1000);
    expect(runAtFps(120)).toBe(1000);
  });

  it('clamps a 500ms frame hitch to 100ms and resets baseline on pause/resume', () => {
    const clock = new LogicalClock();
    clock.start(1000);
    expect(clock.sample(1500)).toBe(100);

    clock.pause();
    expect(clock.sample(2000)).toBe(0);

    clock.start(5000);
    expect(clock.sample(5016.4)).toBe(16);
    expect(clock.sample(5033.2)).toBe(17);
  });
});
