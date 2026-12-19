export type SoundId =
  | 'music'
  | 'move'
  | 'rotate'
  | 'softDrop'
  | 'hardDrop'
  | 'lock'
  | 'clear1'
  | 'clear2'
  | 'clear3'
  | 'clear4'
  | 'levelUp'
  | 'newBest'
  | 'gameOver';

export const AUDIO_REGISTRY: Readonly<Record<SoundId, string>> = {
  music: '/audio/music-sunny-stack.v1.wav',
  move: '/audio/sfx-move.v1.wav',
  rotate: '/audio/sfx-rotate.v1.wav',
  softDrop: '/audio/sfx-soft-drop.v1.wav',
  hardDrop: '/audio/sfx-hard-drop.v1.wav',
  lock: '/audio/sfx-lock.v1.wav',
  clear1: '/audio/sfx-clear-1.v1.wav',
  clear2: '/audio/sfx-clear-2.v1.wav',
  clear3: '/audio/sfx-clear-3.v1.wav',
  clear4: '/audio/sfx-clear-4.v1.wav',
  levelUp: '/audio/sfx-level-up.v1.wav',
  newBest: '/audio/sfx-new-best.v1.wav',
  gameOver: '/audio/sfx-game-over.v1.wav',
};

export const ALL_AUDIO_URLS: readonly string[] = Object.values(AUDIO_REGISTRY);
