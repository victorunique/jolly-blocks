import { useEffect, useRef, useState, useSyncExternalStore, type ReactElement } from 'react';
import { HOME_COPY, PAUSE_COPY, RESULT_COPY, SETTINGS_COPY } from '../content/en-GB.ts';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { HomeScreen } from './screens/HomeScreen.tsx';
import { GameScreen } from './screens/GameScreen.tsx';
import { ResultScreen } from './screens/ResultScreen.tsx';
import { LocalLeaderboard } from './screens/LocalLeaderboard.tsx';
import { SettingsScreen } from './screens/SettingsScreen.tsx';
import { HowToPlayScreen } from './screens/HowToPlayScreen.tsx';
import { AboutScreen } from './screens/AboutScreen.tsx';
import { AppCoordinator, type AppViewState, type ConfirmState } from './appCoordinator.ts';
import type { HudSnapshot } from '../runtime/uiStore.ts';

function useDeviceReducedMotion(): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (): void => { setMatches(mq.matches); };
    mq.addEventListener('change', onChange);
    return () => { mq.removeEventListener('change', onChange); };
  }, []);
  return matches;
}

function getDialogProps(confirm: NonNullable<ConfirmState>, savedNickname: string): {
  readonly title: string;
  readonly body: string;
  readonly badge?: string;
  readonly confirmLabel: string;
} {
  if (confirm.kind === 'replace') {
    return { title: HOME_COPY.replaceTitle(savedNickname), body: HOME_COPY.replaceBody(savedNickname), badge: `${confirm.nickname} · ${confirm.difficulty}`, confirmLabel: HOME_COPY.replaceConfirm };
  }
  if (confirm.kind === 'restart') return { title: PAUSE_COPY.restartTitle, body: PAUSE_COPY.restartBody, confirmLabel: PAUSE_COPY.restart };
  if (confirm.kind === 'discard') return { title: PAUSE_COPY.discardTitle, body: PAUSE_COPY.discardBody, confirmLabel: PAUSE_COPY.discard };
  if (confirm.kind === 'reset') return { title: SETTINGS_COPY.resetTitle, body: SETTINGS_COPY.resetBody, confirmLabel: SETTINGS_COPY.resetConfirm };
  return { title: RESULT_COPY.leaveUnsavedTitle, body: RESULT_COPY.leaveUnsavedBody, confirmLabel: RESULT_COPY.leaveUnsavedConfirm };
}

function renderSecondaryScreen(app: AppCoordinator, state: AppViewState, hud: HudSnapshot, deviceReduced: boolean): ReactElement {
  if (state.screen === 'leaderboard') {
    const diff = hud.runId ? hud.difficulty : state.preferences.difficulty;
    const nick = hud.runId ? hud.nickname : state.preferences.nickname;
    return <LocalLeaderboard repo={app.repo} initialDifficulty={diff} currentNickname={nick} onBack={() => { app.popScreen(); }} />;
  }
  if (state.screen === 'settings') return renderSettings(app, state, deviceReduced);
  if (state.screen === 'help') {
    return <HowToPlayScreen gesturesEnabled={state.preferences.gesturesEnabled} isIosSafari={state.pwa.isIosSafari} onClose={() => { if (!state.preferences.tutorialSeen) app.updatePreferences({ tutorialSeen: true }); app.popScreen(); }} />;
  }
  return <AboutScreen pwa={state.pwa} memoryMode={state.memoryMode} canActivateUpdate={state.returnStack[0] === 'home'} onInstall={() => { void app.pwa.promptInstall(); }} onRetryOffline={() => { void app.pwa.probeOfflineReady(); }} onUpdateNow={() => { app.pwa.activateWaitingUpdate(); }} onBack={() => { app.popScreen(); }} />;
}

function renderActiveScreen(app: AppCoordinator, state: AppViewState, hud: HudSnapshot, deviceReduced: boolean): ReactElement {
  const showUpdate = state.pwa.updateAvailable && !state.updateDismissed;
  if (state.screen === 'boot') return <main className="jb-page" style={{ alignItems: 'center', justifyContent: 'center' }}><p className="jb-tagline">Jolly Blocks</p></main>;
  if (state.screen === 'home') return renderHome(app, state, showUpdate);
  if (state.screen === 'game') return renderGame(app, state, hud);
  if (state.screen === 'result') return renderResult(app, hud, showUpdate);
  return renderSecondaryScreen(app, state, hud, deviceReduced);
}

function renderHome(app: AppCoordinator, state: AppViewState, showUpdate: boolean): ReactElement {
  return (
    <HomeScreen
      nickname={state.preferences.nickname}
      difficulty={state.preferences.difficulty}
      saved={state.saved}
      corruptSaved={state.corruptSaved}
      incompatibleSaved={state.incompatibleSaved}
      memoryMode={state.memoryMode}
      otherTabOwned={state.otherTabOwned}
      tutorialSeen={state.preferences.tutorialSeen}
      starting={state.starting}
      statusMessage={state.statusMessage}
      updateBanner={showUpdate}
      onNicknameChange={(v) => { app.setNicknameDraft(v); }}
      onDifficultyChange={(d) => { app.updatePreferences({ difficulty: d }); }}
      onPlay={(n, d) => { app.requestPlay(n, d); }}
      onResume={() => { void app.resumeSaved(); }}
      onContinueHere={() => { void app.continueHere(); }}
      onOpenLeaderboard={() => { app.pushScreen('leaderboard'); }}
      onOpenHelp={() => { app.pushScreen('help'); }}
      onOpenSettings={() => { app.pushScreen('settings'); }}
      onDismissTutorial={() => { app.updatePreferences({ tutorialSeen: true }); }}
      onUpdateNow={() => { app.pwa.activateWaitingUpdate(); }}
      onUpdateLater={() => { app.dismissUpdate(); }}
    />
  );
}

function renderGame(app: AppCoordinator, state: AppViewState, hud: HudSnapshot): ReactElement {
  return (
    <GameScreen
      hud={hud}
      gesturesEnabled={state.preferences.gesturesEnabled}
      memoryMode={state.memoryMode}
      savingExit={state.savingExit}
      pauseError={state.pauseError}
      getToken={() => app.controller.getCurrentToken()}
      onAttachCanvas={(c) => { app.controller.attachCanvas(c); }}
      onResize={(w, h, dpr) => app.controller.resizeBoard(w, h, dpr)}
      onHorizontalDown={(dir) => { app.controller.pressHorizontal(dir); }}
      onHorizontalUp={(dir) => { app.controller.releaseHorizontal(dir); }}
      onSoftDropDown={() => { app.controller.pressSoftDrop(); }}
      onSoftDropUp={() => { app.controller.releaseSoftDrop(); }}
      onAction={(a) => { app.controller.dispatchAction(a); }}
      onPause={() => { app.controller.pause(); }}
      onResume={() => { app.mixer.unlockFromGesture(); app.controller.resume(); }}
      onSaveAndExit={() => { void app.saveAndExit(); }}
      onRequestRestart={() => { app.setConfirm({ kind: 'restart' }); }}
      onRequestDiscard={() => { app.setConfirm({ kind: 'discard' }); }}
      onOpenSettings={() => { app.pushScreen('settings'); }}
      onOpenHelp={() => { app.controller.pause(); app.pushScreen('help'); }}
    />
  );
}

function renderResult(app: AppCoordinator, hud: HudSnapshot, showUpdate: boolean): ReactElement {
  return (
    <ResultScreen
      hud={hud}
      updateBanner={showUpdate}
      onRetrySave={() => { app.retryFinalise(); }}
      onPlayAgain={() => { app.leaveResult('playAgain'); }}
      onOpenLeaderboard={() => { app.pushScreen('leaderboard'); }}
      onHome={() => { app.leaveResult('home'); }}
      onUpdateNow={() => { app.pwa.activateWaitingUpdate(); }}
      onUpdateLater={() => { app.dismissUpdate(); }}
    />
  );
}

function renderSettings(app: AppCoordinator, state: AppViewState, deviceReduced: boolean): ReactElement {
  const fromHome = state.returnStack[state.returnStack.length - 1] === 'home';
  return (
    <SettingsScreen
      preferences={state.preferences}
      canResetData={fromHome && !state.otherTabOwned}
      devicePrefersReducedMotion={deviceReduced}
      memoryMode={state.memoryMode}
      audioBlocked={app.mixer.isBlocked()}
      saveError={state.settingsError}
      onChange={(patch) => { app.updatePreferences(patch); }}
      onEnableSound={() => { app.mixer.unlockFromGesture(); }}
      onOpenAbout={() => { app.pushScreen('about'); }}
      onRequestReset={() => { app.setConfirm({ kind: 'reset' }); }}
      onBack={() => { app.popScreen(); }}
    />
  );
}

export function App(): ReactElement {
  const appRef = useRef<AppCoordinator | null>(null);
  if (appRef.current === null) appRef.current = new AppCoordinator();
  const app = appRef.current;
  const state = useSyncExternalStore(app.subscribe, app.getState);
  const hud = useSyncExternalStore(app.controller.store.subscribe, app.controller.store.getSnapshot);
  const deviceReduced = useDeviceReducedMotion();

  useEffect(() => {
    app.init();
    return () => { app.dispose(); };
  }, [app]);

  useEffect(() => {
    app.syncMotionAndVisuals(deviceReduced);
  }, [app, state.preferences, deviceReduced]);

  const dialog = state.confirm ? getDialogProps(state.confirm, state.saved?.run.nickname ?? 'Player') : null;

  return (
    <>
      {renderActiveScreen(app, state, hud, deviceReduced)}
      {dialog && (
        <ConfirmDialog open {...dialog} onCancel={() => { app.setConfirm(null); }} onConfirm={() => { void app.confirmActiveDialog(); }} />
      )}
    </>
  );
}
