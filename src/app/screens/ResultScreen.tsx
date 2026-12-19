import { useEffect, useRef, type ReactElement } from 'react';
import type { HudSnapshot } from '../../runtime/uiStore.ts';
import { RESULT_COPY } from '../../content/en-GB.ts';
import { HomeIcon, LeaderboardIcon, SmilingBlocksGraphic, StarIcon } from '../../components/Icons.tsx';

export interface ResultScreenProps {
  readonly hud: HudSnapshot;
  readonly updateBanner: boolean;
  readonly onRetrySave: () => void;
  readonly onPlayAgain: () => void;
  readonly onOpenLeaderboard: () => void;
  readonly onHome: () => void;
  readonly onUpdateNow: () => void;
  readonly onUpdateLater: () => void;
}

function SaveStatusBanner({ hud }: { readonly hud: HudSnapshot }): ReactElement | null {
  if (hud.saveStatus === 'pending') return <p className="jb-field-hint" style={{ textAlign: 'center' }} role="status">{RESULT_COPY.savingScore}</p>;
  if (hud.saveStatus === 'saved') {
    const unchanged = hud.previousBest !== null && hud.score <= hud.previousBest;
    const text = hud.retainedInTop100 ? RESULT_COPY.savedInBrowser : unchanged ? RESULT_COPY.personalBestUnchanged : RESULT_COPY.outsideTop100;
    return <p className="jb-notice-success" style={{ textAlign: 'center', margin: 0 }} role="status">{text}</p>;
  }
  if (hud.saveStatus === 'memory') {
    return <div className="jb-notice" role="status"><span><strong>{RESULT_COPY.memoryOnly}.</strong> {RESULT_COPY.memoryOnlyDetail}</span></div>;
  }
  if (hud.saveStatus === 'failed') {
    return (
      <div className="jb-notice jb-notice-error" role="alert" style={{ flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <strong>{RESULT_COPY.scoreNotSaved}</strong>
        <span>{RESULT_COPY.scoreNotSavedDetail}</span>
      </div>
    );
  }
  return null;
}

function ResultScoreCard({ hud }: { readonly hud: HudSnapshot }): ReactElement {
  const showNewBest = hud.saveStatus === 'saved' && hud.isNewBest;
  return (
    <section className="jb-card jb-result-card" aria-label={RESULT_COPY.finalScore}>
      {showNewBest && <div className="jb-new-best-pill"><StarIcon /><span>{RESULT_COPY.newBest}</span></div>}
      <span className="jb-stat-label">{RESULT_COPY.finalScore}</span>
      <div className="jb-final-score tabular-nums">{hud.score.toLocaleString('en-GB')}</div>
      {hud.previousBest !== null && hud.previousBest !== hud.score && (
        <p className="jb-field-hint">{RESULT_COPY.previousBest(hud.previousBest.toLocaleString('en-GB'))}</p>
      )}
      {!showNewBest && hud.saveStatus === 'saved' && (
        <p className="jb-field-hint">{hud.previousBest === null ? RESULT_COPY.niceOne : RESULT_COPY.niceTry}</p>
      )}
      <div className="jb-result-meta">
        <div><span className="jb-stat-label">{RESULT_COPY.lines}</span><span className="jb-stat-val tabular-nums">{hud.lines}</span></div>
        <div><span className="jb-stat-label">{RESULT_COPY.level}</span><span className="jb-stat-val tabular-nums">{hud.level}</span></div>
      </div>
    </section>
  );
}

function ResultActions(props: ResultScreenProps): ReactElement {
  const pending = props.hud.saveStatus === 'pending';
  if (props.hud.saveStatus === 'failed') {
    return (
      <>
        <button type="button" className="jb-btn jb-btn-primary" onClick={props.onRetrySave}>{RESULT_COPY.retry}</button>
        <div className="jb-home-secondary">
          <button type="button" className="jb-btn" style={{ fontSize: 14 }} onClick={props.onPlayAgain}>{RESULT_COPY.playAgain}</button>
          <button type="button" className="jb-btn" style={{ fontSize: 14 }} onClick={props.onOpenLeaderboard}>{RESULT_COPY.leaderboard}</button>
          <button type="button" className="jb-btn" style={{ fontSize: 14 }} onClick={props.onHome}>{RESULT_COPY.home}</button>
        </div>
      </>
    );
  }
  return (
    <>
      <button type="button" className="jb-btn jb-btn-primary" disabled={pending} onClick={props.onPlayAgain}>{RESULT_COPY.playAgain}</button>
      <div className="jb-ctrl-row-2">
        <button type="button" className="jb-btn" onClick={props.onOpenLeaderboard}><LeaderboardIcon size={18} /><span>{RESULT_COPY.leaderboard}</span></button>
        <button type="button" className="jb-btn" disabled={pending} onClick={props.onHome}><HomeIcon size={18} /><span>{RESULT_COPY.home}</span></button>
      </div>
    </>
  );
}

export function ResultScreen(props: ResultScreenProps): ReactElement {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => { headingRef.current?.focus(); }, []);
  return (
    <main className="jb-page">
      <header className="jb-brand-block">
        <SmilingBlocksGraphic compact />
        <h1 ref={headingRef} tabIndex={-1} style={{ margin: '4px 0 0', fontFamily: 'var(--font-display)', fontSize: 32 }}>{RESULT_COPY.title}</h1>
        <p style={{ margin: 0, color: 'var(--color-muted)', fontWeight: 600 }}><bdi>{props.hud.nickname}</bdi> · {props.hud.difficulty}</p>
      </header>
      <ResultScoreCard hud={props.hud} />
      <SaveStatusBanner hud={props.hud} />
      {props.updateBanner && props.hud.saveStatus === 'saved' && (
        <div className="jb-notice" role="status">
          <span>A new version of Jolly Blocks is ready.</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="jb-btn jb-btn-primary" onClick={props.onUpdateNow}>Update now</button>
            <button type="button" className="jb-btn" onClick={props.onUpdateLater}>Later</button>
          </div>
        </div>
      )}
      <ResultActions {...props} />
    </main>
  );
}
