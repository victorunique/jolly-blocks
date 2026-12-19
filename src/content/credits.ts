export interface AssetCredit {
  readonly category: 'Visuals' | 'Music' | 'Sound effects' | 'Typography';
  readonly title: string;
  readonly author: string;
  readonly method: string;
  readonly licence: string;
}

export const ASSET_CREDITS: readonly AssetCredit[] = [
  {
    category: 'Visuals',
    title: 'Jolly Blocks brand mark, pieces, diagrams and PWA icons',
    author: 'Jolly Blocks project',
    method: 'Original geometric vector artwork and programmatically rasterised PNG icons',
    licence: 'Original project asset (MIT)',
  },
  {
    category: 'Music',
    title: 'Sunny Stack Loop (32 s seamless loop)',
    author: 'Jolly Blocks project',
    method: 'Original synthesised marimba, soft percussion and bass (PCM WAV, 22.05 kHz mono)',
    licence: 'Original project asset (MIT)',
  },
  {
    category: 'Sound effects',
    title: 'Jolly Blocks original UI & gameplay SFX pack (11 clips)',
    author: 'Jolly Blocks project',
    method: 'Original procedural DSP synthesis (PCM WAV, 22.05 kHz mono)',
    licence: 'Original project asset (MIT)',
  },
  {
    category: 'Typography',
    title: 'System rounded sans-serif stack',
    author: 'Device operating system',
    method: 'Local ui-rounded and system-ui font stack with zero remote font requests',
    licence: 'System provided',
  },
];
