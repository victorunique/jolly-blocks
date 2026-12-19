import type { DomainEvent } from '../game/model.ts';
import { AUDIO_REGISTRY, type SoundId } from './assets.ts';

const MOVE_THROTTLE_MS = 70;
const MAX_SFX_VOICES = 6;
const PRIORITY_SOUNDS = new Set<SoundId>(['clear1', 'clear2', 'clear3', 'clear4', 'levelUp', 'newBest', 'gameOver']);

export interface AudioSettings {
  readonly musicEnabled: boolean;
  readonly musicVolume: number;
  readonly sfxEnabled: boolean;
  readonly sfxVolume: number;
}

export class AudioMixer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private readonly buffers = new Map<SoundId, AudioBuffer>();
  private readonly pendingLoads = new Map<SoundId, Promise<AudioBuffer | null>>();
  private musicSource: AudioBufferSourceNode | null = null;
  private readonly activeVoices = new Set<AudioBufferSourceNode>();
  private settings: AudioSettings = {
    musicEnabled: true,
    musicVolume: 35,
    sfxEnabled: true,
    sfxVolume: 45,
  };
  private musicPlayingRunId: string | null = null;
  private lastMoveAtMs = -Infinity;
  private blocked = false;
  private disposed = false;

  public isBlocked(): boolean {
    return this.blocked;
  }

  public unlockFromGesture(): boolean {
    if (this.disposed) return false;
    const AudioCtor = window.AudioContext;
    if (typeof AudioCtor !== 'function') return false;
    try {
      if (!this.ctx) {
        this.ctx = new AudioCtor();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.applyGains();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().then(
          () => { this.blocked = false; },
          () => { this.blocked = true; },
        );
      }
      this.blocked = false;
      return true;
    } catch {
      this.blocked = true;
      return false;
    }
  }

  public updateSettings(next: AudioSettings): void {
    this.settings = next;
    this.applyGains();
    if (!next.musicEnabled) {
      this.stopMusicSource();
    } else if (this.musicPlayingRunId !== null && !this.musicSource) {
      void this.ensureMusicStarted(this.musicPlayingRunId);
    }
  }

  public startMusic(runId: string): void {
    this.musicPlayingRunId = runId;
    if (!this.settings.musicEnabled) return;
    void this.ensureMusicStarted(runId);
  }

  public pauseAll(): void {
    this.musicPlayingRunId = null;
    this.stopMusicSource();
    this.stopAllSfx();
  }

  public fadeOutMusic(): void {
    this.musicPlayingRunId = null;
    if (this.ctx && this.musicGain && this.musicSource) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
      this.musicGain.gain.linearRampToValueAtTime(0, now + 0.25);
      const src = this.musicSource;
      this.musicSource = null;
      window.setTimeout(() => {
        try { src.stop(); } catch { /* already stopped */ }
        this.applyGains();
      }, 280);
    } else {
      this.stopMusicSource();
    }
  }

  public playEvents(events: readonly DomainEvent[]): void {
    if (!this.settings.sfxEnabled || this.settings.sfxVolume <= 0 || !this.ctx) return;
    const hasHardDrop = events.some((e) => e.type === 'DROPPED' && e.hard);
    for (const event of events) {
      this.playSingleEvent(event, hasHardDrop);
    }
  }

  public playSfx(id: SoundId): void {
    if (id === 'music' || !this.settings.sfxEnabled || this.settings.sfxVolume <= 0 || !this.ctx) {
      return;
    }
    if (id === 'move') {
      const now = performance.now();
      if (now - this.lastMoveAtMs < MOVE_THROTTLE_MS) return;
      this.lastMoveAtMs = now;
    }
    void this.loadBuffer(id).then((buffer) => {
      if (buffer && !this.disposed) this.startSfxVoice(id, buffer);
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.pauseAll();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  private playSingleEvent(event: DomainEvent, hasHardDrop: boolean): void {
    if (event.type === 'MOVED') { this.playSfx('move'); return; }
    if (event.type === 'ROTATED' || event.type === 'HELD') { this.playSfx('rotate'); return; }
    if (event.type === 'DROPPED') { this.playSfx(event.hard ? 'hardDrop' : 'softDrop'); return; }
    if (event.type === 'LOCKED') { if (!hasHardDrop) this.playSfx('lock'); return; }
    if (event.type === 'CLEARED') { this.playClearSfx(event.count); return; }
    if (event.type === 'LEVEL_UP') { this.playSfx('levelUp'); return; }
    this.fadeOutMusic();
    this.playSfx('gameOver');
  }

  private playClearSfx(count: number): void {
    if (count >= 4) this.playSfx('clear4');
    else if (count === 3) this.playSfx('clear3');
    else if (count === 2) this.playSfx('clear2');
    else this.playSfx('clear1');
  }

  private applyGains(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const musicTarget = this.settings.musicEnabled ? this.settings.musicVolume / 100 : 0;
    const sfxTarget = this.settings.sfxEnabled ? this.settings.sfxVolume / 100 : 0;
    this.musicGain.gain.setTargetAtTime(musicTarget, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.01);
  }

  private async ensureMusicStarted(runId: string): Promise<void> {
    if (!this.ctx || !this.musicGain || this.musicSource) return;
    const buffer = await this.loadBuffer('music');
    if (!buffer || this.disposed || this.musicPlayingRunId !== runId || !this.settings.musicEnabled) {
      return;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(this.musicGain);
    src.start(0);
    this.musicSource = src;
  }

  private stopMusicSource(): void {
    if (!this.musicSource) return;
    try { this.musicSource.stop(); } catch { /* already stopped */ }
    this.musicSource.disconnect();
    this.musicSource = null;
  }

  private startSfxVoice(id: SoundId, buffer: AudioBuffer): void {
    if (!this.ctx || !this.sfxGain) return;
    if (this.activeVoices.size >= MAX_SFX_VOICES) {
      if (!PRIORITY_SOUNDS.has(id)) return;
      const oldest = this.activeVoices.values().next().value;
      if (oldest) {
        try { oldest.stop(); } catch { /* ignore */ }
        this.activeVoices.delete(oldest);
      }
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.sfxGain);
    this.activeVoices.add(src);
    src.onended = () => {
      this.activeVoices.delete(src);
      src.disconnect();
    };
    src.start(0);
  }

  private stopAllSfx(): void {
    for (const src of this.activeVoices) {
      try { src.stop(); } catch { /* ignore */ }
      src.disconnect();
    }
    this.activeVoices.clear();
  }

  private loadBuffer(id: SoundId): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(id);
    if (cached) return Promise.resolve(cached);
    const pending = this.pendingLoads.get(id);
    if (pending) return pending;
    const job = this.fetchAndDecode(id);
    this.pendingLoads.set(id, job);
    return job;
  }

  private async fetchAndDecode(id: SoundId): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    try {
      const response = await fetch(AUDIO_REGISTRY[id], { cache: 'default' });
      if (!response.ok) return null;
      const bytes = await response.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(bytes);
      this.buffers.set(id, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      this.pendingLoads.delete(id);
    }
  }
}
