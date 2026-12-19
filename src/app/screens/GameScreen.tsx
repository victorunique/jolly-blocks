import { useEffect, useRef, type ReactElement } from 'react';
import type { Action } from '../../game/model.ts';
import type { HorizontalDirection } from '../../input/repeat.ts';
import type { HudSnapshot } from '../../runtime/uiStore.ts';
import { EMPTY_VALUE, GAME_COPY, HELP_COPY, PAUSE_COPY } from '../../content/en-GB.ts';
import { BoardCanvas } from '../../components/BoardCanvas.tsx';
import { Controls } from '../../components/Controls.tsx';
import { HelpIcon, PauseIcon, PlayIcon, SettingsIcon } from '../../components/Icons.tsx';
import { PiecePreview } from '../../components/PiecePreview.tsx';
import { PIECE_DEFINITIONS } from '../../game/pieces.ts';

export interface GameScreenProps {
  readonly hud: HudSnapshot;
  readonly gesturesEnabled: boolean;
  readonly memoryMode: boolean;
  readonly savingExit: boolean;
  readonly pauseError: string | null;
  readonly getToken: () => number;
  readonly onAttachCanvas: (canvas: HTMLCanvasElement | null) => void;
  readonly onResize: (w: number, h: number, dpr: number) => number;
  readonly onHorizontalDown: (dir: HorizontalDirection) => void;
  readonly onHorizontalUp: (dir: HorizontalDirection) => void;
  readonly onSoftDropDown: () => void;
  readonly onSoftDropUp: () => void;
  readonly onAction: (action: Action) => void;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onSaveAndExit: () => void;
  readonly onRequestRestart: () => void;
  readonly onRequestDiscard: () => void;
  readonly onOpenSettings: () => void;
  readonly onOpenHelp: () => void;
}

function fmt(val: number | null): string {
  return val === null ? EMPTY_VALUE : val.toLocaleString('en-GB');
}

function MobileTopHud({ hud, holdName, nextNames, onPause }: {
  readonly hud: HudSnapshot;
  readonly holdName: string;
  readonly nextNames: string;
  readonly onPause: () => void;
}): ReactElement {
  return (
    <header className="jb-game-top-mobile">
      <div className="jb-hud-bar">
        <div><span className="jb-stat-label">{GAME_COPY.score}</span><span className="jb-stat-val jb-stat-score tabular-nums">{fmt(hud.score)}</span></div>
        <div><span className="jb-stat-label">{GAME_COPY.best}</span><span className="jb-stat-val tabular-nums">{fmt(hud.bestScore)}</span></div>
        <div><span className="jb-stat-label">{GAME_COPY.level}</span><span className="jb-stat-val tabular-nums">{hud.level}</span></div>
        <div><span className="jb-stat-label">{GAME_COPY.lines}</span><span className="jb-stat-val tabular-nums">{hud.lines}</span></div>
        <button type="button" className="jb-btn" style={{ padding: '8px 10px' }} aria-label={GAME_COPY.pause} onClick={onPause}><PauseIcon /></button>
      </div>
      <div className="jb-preview-strip">
        <div className="jb-preview-pill" aria-label={`Hold, ${holdName}`}><span className="jb-preview-title">{GAME_COPY.hold}</span><PiecePreview pieceId={hud.hold} cellPx={11} label={`Hold, ${holdName}`} /></div>
        <div className="jb-preview-pill" aria-label={`Next, ${nextNames}`}>
          <span className="jb-preview-title">{GAME_COPY.next}</span>
          <div className="jb-next-pair"><PiecePreview pieceId={hud.next?.[0] ?? null} cellPx={11} /><span className="jb-next-divider" aria-hidden="true" /><PiecePreview pieceId={hud.next?.[1] ?? null} cellPx={11} /></div>
        </div>
      </div>
    </header>
  );
}

function DesktopLeftColumn(props: GameScreenProps & { readonly holdName: string }): ReactElement {
  const { hud } = props;
  return (
    <aside className="jb-game-col-left">
      <div className="jb-side-stack">
        <div className="jb-desktop-wordmark"><span className="jb-wordmark" style={{ fontSize: 28 }}><span className="jb-wordmark-jolly">Jolly</span> <span className="jb-wordmark-blocks">Blocks</span></span></div>
        <section className="jb-card jb-side-stats" aria-label="Game stats">
          <div className="jb-side-player-row"><strong><bdi>{hud.nickname}</bdi></strong><span style={{ color: 'var(--color-brand)', fontWeight: 700, fontSize: 14 }}>{hud.difficulty}</span></div>
          <div><span className="jb-stat-label">{GAME_COPY.score}</span><span className="jb-side-big-score tabular-nums">{fmt(hud.score)}</span></div>
          <div className="jb-side-substats">
            <div><span className="jb-stat-label">{GAME_COPY.best}</span><span className="jb-stat-val tabular-nums">{fmt(hud.bestScore)}</span></div>
            <div><span className="jb-stat-label">{GAME_COPY.level}</span><span className="jb-stat-val tabular-nums">{hud.level}</span></div>
            <div><span className="jb-stat-label">{GAME_COPY.lines}</span><span className="jb-stat-val tabular-nums">{hud.lines}</span></div>
          </div>
        </section>
        <div className="jb-preview-pill" aria-label={`Hold, ${props.holdName}`}><span className="jb-preview-title">{GAME_COPY.hold}</span><PiecePreview pieceId={hud.hold} cellPx={15} label={`Hold, ${props.holdName}`} /></div>
      </div>
      <div className="jb-side-stack">
        <p className="jb-section-caption">{GAME_COPY.move}</p>
        <Controls group="move" holdUsed={hud.holdUsed} getToken={props.getToken} onHorizontalDown={props.onHorizontalDown} onHorizontalUp={props.onHorizontalUp} onSoftDropDown={props.onSoftDropDown} onSoftDropUp={props.onSoftDropUp} onAction={props.onAction} />
      </div>
    </aside>
  );
}

function DesktopRightColumn(props: GameScreenProps & { readonly nextNames: string }): ReactElement {
  const { hud } = props;
  return (
    <aside className="jb-game-col-right">
      <div className="jb-side-stack">
        <div className="jb-side-top-actions">
          <button type="button" className="jb-btn" style={{ padding: '8px 10px', fontSize: 14 }} onClick={props.onOpenHelp}><HelpIcon size={18} /><span>{GAME_COPY.howToPlay}</span></button>
          <button type="button" className="jb-btn" style={{ padding: '8px 10px', fontSize: 14 }} onClick={props.onPause}><PauseIcon size={18} /><span>{GAME_COPY.pause}</span></button>
        </div>
        <div className="jb-preview-pill" aria-label={`Next, ${props.nextNames}`}>
          <span className="jb-preview-title">{GAME_COPY.next}</span>
          <div className="jb-next-pair"><PiecePreview pieceId={hud.next?.[0] ?? null} cellPx={15} /><span className="jb-next-divider" aria-hidden="true" /><PiecePreview pieceId={hud.next?.[1] ?? null} cellPx={15} /></div>
        </div>
        <section className="jb-card jb-kbd-card" aria-label={HELP_COPY.keyboardHeading}>
          <h2>{HELP_COPY.keyboardHeading}</h2>
          {HELP_COPY.compactShortcuts.map((s) => (
            <div key={s.label} className="jb-kbd-row"><span>{s.label}</span><span className="jb-kbd-chip">{s.keys}</span></div>
          ))}
        </section>
      </div>
      <div className="jb-side-stack">
        <p className="jb-section-caption">{GAME_COPY.rotate}</p>
        <Controls group="turn" holdUsed={hud.holdUsed} getToken={props.getToken} onHorizontalDown={props.onHorizontalDown} onHorizontalUp={props.onHorizontalUp} onSoftDropDown={props.onSoftDropDown} onSoftDropUp={props.onSoftDropUp} onAction={props.onAction} />
      </div>
    </aside>
  );
}

function PauseOverlay(props: GameScreenProps): ReactElement {
  const resumeBtnRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { resumeBtnRef.current?.focus(); }, []);
  const saveLabel = props.savingExit ? PAUSE_COPY.saving : props.memoryMode ? PAUSE_COPY.keepInTab : PAUSE_COPY.saveAndExit;
  return (
    <div className="jb-scrim" role="presentation">
      <div className="jb-card jb-dialog" role="dialog" aria-modal="true" aria-labelledby="jb-pause-title">
        <h2 id="jb-pause-title" className="jb-dialog-title">{PAUSE_COPY.title}</h2>
        <p className="jb-dialog-body"><bdi>{props.hud.nickname}</bdi> · {props.hud.difficulty}</p>
        {props.pauseError && <div className="jb-notice jb-notice-error" role="alert"><span>{props.pauseError}</span></div>}
        <button ref={resumeBtnRef} type="button" className="jb-btn jb-btn-primary" onClick={props.onResume}><PlayIcon /><span>{PAUSE_COPY.resume}</span></button>
        <button type="button" className="jb-btn" disabled={props.savingExit} onClick={props.onSaveAndExit}>{saveLabel}</button>
        <div className="jb-ctrl-row-2">
          <button type="button" className="jb-btn" style={{ fontSize: 14 }} onClick={props.onOpenSettings}><SettingsIcon size={18} /><span>{PAUSE_COPY.settings}</span></button>
          <button type="button" className="jb-btn" style={{ fontSize: 14 }} onClick={props.onOpenHelp}><HelpIcon size={18} /><span>{PAUSE_COPY.howToPlay}</span></button>
        </div>
        <hr className="jb-pause-divider" />
        <button type="button" className="jb-btn" onClick={props.onRequestRestart}>{PAUSE_COPY.restart}</button>
        <button type="button" className="jb-btn jb-btn-danger-text" onClick={props.onRequestDiscard}>{PAUSE_COPY.discard}</button>
      </div>
    </div>
  );
}

export function GameScreen(props: GameScreenProps): ReactElement {
  const { hud } = props;
  const paused = hud.status === 'paused';
  const holdName = hud.hold ? PIECE_DEFINITIONS[hud.hold].name : 'empty';
  const nextNames = hud.next ? `${PIECE_DEFINITIONS[hud.next[0]].name}, then ${PIECE_DEFINITIONS[hud.next[1]].name}` : '';
  return (
    <div className="jb-game-shell">
      <div className="sr-only" aria-live="polite" aria-atomic="true">{paused ? PAUSE_COPY.title : hud.banner?.text ?? ''}</div>
      <MobileTopHud hud={hud} holdName={holdName} nextNames={nextNames} onPause={props.onPause} />
      <DesktopLeftColumn {...props} holdName={holdName} />
      <main className="jb-board-stage" aria-label="Game area">
        {hud.banner && <div className="jb-event-banner">{hud.banner.text}</div>}
        <BoardCanvas gesturesEnabled={props.gesturesEnabled && !paused} getToken={props.getToken} onAttachCanvas={props.onAttachCanvas} onResize={props.onResize} onAction={props.onAction} />
      </main>
      <DesktopRightColumn {...props} nextNames={nextNames} />
      <footer className="jb-game-bottom-mobile">
        <Controls group="all" holdUsed={hud.holdUsed} getToken={props.getToken} onHorizontalDown={props.onHorizontalDown} onHorizontalUp={props.onHorizontalUp} onSoftDropDown={props.onSoftDropDown} onSoftDropUp={props.onSoftDropUp} onAction={props.onAction} />
      </footer>
      {paused && <PauseOverlay {...props} />}
    </div>
  );
}
