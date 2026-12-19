import type { Difficulty } from '../game/model.ts';

export const APP_TITLE = 'Jolly Blocks';
export const APP_TAGLINE = 'Stack. Clear. Smile.';
export const APP_DISPLAY_VERSION = 'Jolly Blocks 1.0';
export const DEFAULT_NICKNAME = 'Player';
export const EMPTY_VALUE = '—';

export const DIFFICULTY_HINTS: Readonly<Record<Difficulty, string>> = {
  Easy: 'Take your time.',
  Normal: 'A steady pace to get you going.',
  Hard: 'Faster falls. Think ahead.',
  Expert: 'Fast from the first piece.',
};

export const HOME_COPY = {
  nicknameLabel: 'Nickname',
  nicknameHint: 'Use a different nickname for each player.',
  nicknameTooLong: 'Use 20 characters or fewer.',
  nicknameInvalidChars: 'Remove the unsupported characters.',
  difficultyLabel: 'Difficulty',
  play: 'Play',
  starting: 'Starting...',
  resume: 'Resume',
  newGame: 'New game',
  savedGameTitle: 'Saved game',
  playerLabel: 'Player',
  scoreLabel: 'Score',
  leaderboard: 'Leaderboard',
  howToPlay: 'How to play',
  settings: 'Settings',
  firstTimePrompt: 'New here? See how to play.',
  dismiss: 'Dismiss',
  memoryWarning: "Scores and games won't be saved after you close this tab.",
  otherTabBanner: 'This game is open in another tab.',
  continueHere: 'Continue here',
  corruptSave: "We couldn't open this saved game.",
  incompatibleRules: 'This saved game uses different rules.',
  replaceTitle: (name: string) => `Replace ${name}'s saved game?`,
  replaceBody: (name: string) =>
    `Starting a new game will delete ${name}'s game. Saved scores will stay.`,
  replaceConfirm: 'Replace and play',
  savedChanged: 'The saved game has changed. Check it before starting.',
  cancel: 'Cancel',
} as const;

export const GAME_COPY = {
  score: 'Score',
  best: 'Best',
  level: 'Level',
  lines: 'Lines',
  hold: 'Hold',
  next: 'Next',
  pause: 'Pause',
  howToPlay: 'How to play',
  move: 'Move',
  rotate: 'Rotate',
  drop: 'Drop',
  holdAvailableAfterLanding: 'Available after landing',
  holdEmptyAria: 'Hold, empty',
  dropAria: 'Drop, hard drop',
  downAria: 'Down, soft drop',
  leftAria: 'Move left',
  rightAria: 'Move right',
  rotateLeftAria: 'Rotate anticlockwise',
  rotateRightAria: 'Rotate clockwise',
  boardAria: 'Jolly Blocks game board, 9 columns by 18 rows',
  allClear: 'All clear!',
  combo: (count: number) => `Combo ×${count}`,
  levelBanner: (level: number) => `Level ${level}`,
  saveFailedInline: "Couldn't save your progress.",
  movedToOtherTab: 'Play has moved to another tab.',
} as const;

export const PAUSE_COPY = {
  title: 'Paused',
  resume: 'Resume',
  saveAndExit: 'Save and exit',
  keepInTab: 'Keep in this tab',
  saving: 'Saving...',
  settings: 'Settings',
  howToPlay: 'How to play',
  restart: 'Restart',
  discard: 'Discard game',
  saveError: "Couldn't save your game.",
  retry: 'Retry',
  restartTitle: 'Restart this game?',
  restartBody: 'Your current progress will be lost.',
  discardTitle: 'Discard this game?',
  discardBody: "You won't be able to resume it.",
} as const;

export const RESULT_COPY = {
  title: 'Game over',
  finalScore: 'Final score',
  newBest: 'New best!',
  niceOne: 'Nice one!',
  niceTry: 'Nice try!',
  previousBest: (score: string) => `Previous best · ${score}`,
  lines: 'Lines',
  level: 'Level',
  savingScore: 'Saving score...',
  savedInBrowser: 'Saved in this browser',
  personalBestUnchanged: 'Personal best unchanged.',
  scoreNotSaved: 'Score not saved',
  scoreNotSavedDetail: 'Your last save may still be here. Try again before you leave.',
  memoryOnly: 'This tab only',
  memoryOnlyDetail: "Scores won't be saved after you close this tab.",
  outsideTop100: 'Outside the top 100',
  retry: 'Retry',
  playAgain: 'Play again',
  leaderboard: 'Leaderboard',
  home: 'Home',
  leaveUnsavedTitle: 'Leave without saving this score?',
  leaveUnsavedBody: 'Your previous saved game may still appear.',
  leaveUnsavedConfirm: 'Leave without saving',
} as const;

export const LEADERBOARD_COPY = {
  title: 'Leaderboard',
  subtitleBrowser: 'This browser only',
  subtitleMemory: 'This tab only',
  rank: 'Rank',
  player: 'Player',
  bestScore: 'Best score',
  lines: 'Lines',
  level: 'Level',
  you: 'You',
  yourBest: 'Your best',
  empty: 'No scores yet. Play a game to get started.',
  footer: 'Showing the top 20. Up to 100 best scores are kept for each difficulty.',
  loadError: "Couldn't load scores.",
  retry: 'Retry',
  back: 'Back',
} as const;

export const SETTINGS_COPY = {
  title: 'Settings',
  music: 'Music',
  soundEffects: 'Sound effects',
  landingGuide: 'Show landing guide',
  touchGestures: 'Touch gestures',
  reduceMotion: 'Reduce motion',
  reduceMotionHint: 'Follows your device when off.',
  reduceMotionDeviceActive: 'On for this device.',
  about: 'About',
  resetData: 'Reset local data',
  resetTitle: 'Reset local data?',
  resetBody: 'This removes your scores, saved game and settings from this browser. Offline game files will stay.',
  resetConfirm: 'Reset local data',
  resetDone: 'Local data cleared.',
  resetError: "Couldn't reset local data. Try again.",
  memorySaveNotice: 'Changes will only apply in this tab.',
  enableSound: 'Enable sound',
  on: 'On',
  off: 'Off',
} as const;

export const HELP_COPY = {
  title: 'How to play',
  gotIt: 'Got it',
  topRoomTip: 'Leave room at the top for the next piece.',
  gesturesOffNote: 'Touch gestures are off. Use the buttons or turn gestures on in Settings.',
  keyboardHeading: 'Keyboard',
  iosInstallNote: 'On iPhone or iPad, open Share, then choose Add to Home Screen.',
  steps: [
    {
      title: '1 · Move',
      short: 'Slide left or right, or use the arrow buttons.',
      detail: 'Slide down to move down one step at a time.',
    },
    {
      title: '2 · Rotate',
      short: 'Tap to turn right. Use the curved arrows to turn either way.',
      detail: 'Tap the board to rotate clockwise. The left curved arrow turns the other way.',
    },
    {
      title: '3 · Clear rows',
      short: 'Fill a row from side to side to clear it.',
      detail: 'The dotted outline shows where your piece will land. Clear 8 rows to level up.',
    },
    {
      title: '4 · Hold and drop',
      short: 'Hold swaps a piece. Drop lands it straight away.',
      detail:
        'Hold saves your piece if the slot is empty. Use it again after the next piece lands. Drop locks the piece immediately.',
    },
  ],
  shortcuts: [
    { label: 'Move', keys: '← / → or A / D' },
    { label: 'Soft drop', keys: '↓ or S' },
    { label: 'Rotate left / right', keys: 'Z / X or ↑' },
    { label: 'Hold', keys: 'C / Shift' },
    { label: 'Drop', keys: 'Space' },
    { label: 'Pause / Help', keys: 'Esc / P / H' },
  ],
  compactShortcuts: [
    { label: 'Move', keys: 'A / D' },
    { label: 'Soft drop', keys: 'S' },
    { label: 'Rotate left / right', keys: 'Z / X' },
    { label: 'Hold', keys: 'C / Shift' },
    { label: 'Drop', keys: 'Space' },
    { label: 'Pause / Help', keys: 'Esc / H' },
  ],
} as const;

export const ABOUT_COPY = {
  title: 'About',
  version: APP_DISPLAY_VERSION,
  offlineChecking: 'Checking offline play...',
  offlineReady: 'Ready to play offline',
  offlineNotReady: "Offline play isn't ready yet.",
  install: 'Install',
  updateReady: 'A new version of Jolly Blocks is ready.',
  updateNow: 'Update now',
  later: 'Later',
  updateOtherTabs: 'Save and close other Jolly Blocks tabs before updating.',
  updateFailed: 'Update failed. Try again later.',
  privacyHeading: 'Privacy',
  privacyBrowser:
    'Your nickname, scores, settings and saved game stay in this browser. They don’t sync across devices. Clearing site data can remove them. You can also use Reset local data in Settings from the home screen.',
  privacyMemory:
    'Storage is unavailable right now, so your nickname, scores, settings and saved game stay in this tab only and will clear when you close it.',
  privacyHosting:
    'Jolly Blocks doesn’t send gameplay data to a server. The hosting provider may keep standard access logs.',
  creditsHeading: 'Credits',
} as const;
