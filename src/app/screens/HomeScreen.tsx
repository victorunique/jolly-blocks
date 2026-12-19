import { useState, type ReactElement } from 'react';
import type { Difficulty } from '../../game/model.ts';
import { DIFFICULTY_ORDER } from '../../game/rules.ts';
import type { SessionRecord } from '../../storage/types.ts';
import { normaliseNickname } from '../../storage/ranking.ts';
import { APP_TAGLINE, DIFFICULTY_HINTS, HOME_COPY } from '../../content/en-GB.ts';
import { CheckIcon, EditIcon, HelpIcon, LeaderboardIcon, PlayIcon, SettingsIcon, SmilingBlocksGraphic } from '../../components/Icons.tsx';

export interface HomeScreenProps {
  readonly nickname: string;
  readonly difficulty: Difficulty;
  readonly saved: SessionRecord | null;
  readonly corruptSaved: boolean;
  readonly incompatibleSaved: boolean;
  readonly memoryMode: boolean;
  readonly otherTabOwned: boolean;
  readonly tutorialSeen: boolean;
  readonly starting: boolean;
  readonly statusMessage: string | null;
  readonly updateBanner: boolean;
  readonly onNicknameChange: (value: string) => void;
  readonly onDifficultyChange: (difficulty: Difficulty) => void;
  readonly onPlay: (nickname: string, difficulty: Difficulty) => void;
  readonly onResume: () => void;
  readonly onContinueHere: () => void;
  readonly onOpenLeaderboard: () => void;
  readonly onOpenHelp: () => void;
  readonly onOpenSettings: () => void;
  readonly onDismissTutorial: () => void;
  readonly onUpdateNow: () => void;
  readonly onUpdateLater: () => void;
}

function HomeNotices(props: HomeScreenProps): ReactElement {
  return (
    <>
      {props.memoryMode && <div className="jb-notice jb-notice-error" role="status"><span>{HOME_COPY.memoryWarning}</span></div>}
      {props.otherTabOwned && (
        <div className="jb-notice" role="status">
          <span>{HOME_COPY.otherTabBanner}</span>
          <button type="button" className="jb-btn jb-btn-primary" onClick={props.onContinueHere}>{HOME_COPY.continueHere}</button>
        </div>
      )}
      {props.corruptSaved && <div className="jb-notice jb-notice-error" role="status"><span>{HOME_COPY.corruptSave}</span></div>}
      {props.incompatibleSaved && <div className="jb-notice jb-notice-error" role="status"><span>{HOME_COPY.incompatibleRules}</span></div>}
      {props.statusMessage && <div className="jb-notice jb-notice-success" role="status"><span>{props.statusMessage}</span></div>}
      {props.updateBanner && (
        <div className="jb-notice" role="status">
          <span>A new version of Jolly Blocks is ready.</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="jb-btn jb-btn-primary" onClick={props.onUpdateNow}>Update now</button>
            <button type="button" className="jb-btn" onClick={props.onUpdateLater}>Later</button>
          </div>
        </div>
      )}
    </>
  );
}

function SavedGameSection({ saved, starting, onResume, onNewGame }: {
  readonly saved: SessionRecord;
  readonly starting: boolean;
  readonly onResume: () => void;
  readonly onNewGame: () => void;
}): ReactElement {
  return (
    <>
      <section className="jb-card jb-saved-card" aria-label={HOME_COPY.savedGameTitle}>
        <h2>{HOME_COPY.savedGameTitle}</h2>
        <div className="jb-saved-meta">
          <div><span className="jb-stat-label">{HOME_COPY.playerLabel}</span><span className="jb-stat-val"><bdi>{saved.run.nickname}</bdi></span></div>
          <div><span className="jb-stat-label">{HOME_COPY.difficultyLabel}</span><span className="jb-stat-val">{saved.run.difficulty}</span></div>
          <div><span className="jb-stat-label">{HOME_COPY.scoreLabel}</span><span className="jb-stat-val jb-stat-score tabular-nums">{saved.run.score.toLocaleString('en-GB')}</span></div>
        </div>
        <button type="button" className="jb-btn jb-btn-primary" disabled={starting} onClick={onResume}>
          <PlayIcon /><span>{starting ? HOME_COPY.starting : HOME_COPY.resume}</span>
        </button>
      </section>
      <button type="button" className="jb-btn" onClick={onNewGame}>{HOME_COPY.newGame}</button>
    </>
  );
}

function NicknameField({ value, error, onChange }: {
  readonly value: string;
  readonly error: string | null;
  readonly onChange: (v: string) => void;
}): ReactElement {
  return (
    <div className="jb-field">
      <label htmlFor="jb-nickname" className="jb-field-label">{HOME_COPY.nicknameLabel}</label>
      <div className="jb-input-wrap">
        <input
          id="jb-nickname"
          type="text"
          className="jb-input"
          value={value}
          maxLength={32}
          enterKeyHint="done"
          aria-describedby={error ? 'jb-nick-err' : 'jb-nick-hint'}
          aria-invalid={error !== null}
          onChange={(e) => { onChange(e.target.value); }}
        />
        <span className="jb-input-icon" aria-hidden="true"><EditIcon /></span>
      </div>
      {error ? <p id="jb-nick-err" className="jb-field-error" role="alert">{error}</p> : <p id="jb-nick-hint" className="jb-field-hint">{HOME_COPY.nicknameHint}</p>}
    </div>
  );
}

function DifficultySelector({ difficulty, onChange }: {
  readonly difficulty: Difficulty;
  readonly onChange: (d: Difficulty) => void;
}): ReactElement {
  return (
    <fieldset className="jb-field" style={{ border: 0, margin: 0, padding: 0 }}>
      <legend className="jb-field-label" style={{ marginBottom: 6 }}>{HOME_COPY.difficultyLabel}</legend>
      <div className="jb-diff-grid" role="radiogroup" aria-describedby="jb-diff-hint">
        {DIFFICULTY_ORDER.map((diff) => {
          const selected = diff === difficulty;
          return (
            <button key={diff} type="button" role="radio" aria-checked={selected} className={`jb-btn jb-diff-btn ${selected ? 'jb-btn-selected' : ''}`} onClick={() => { onChange(diff); }}>
              {selected && <CheckIcon size={14} />}
              <span>{diff}</span>
            </button>
          );
        })}
      </div>
      <p id="jb-diff-hint" className="jb-field-hint" style={{ marginTop: 6 }}>{DIFFICULTY_HINTS[difficulty]}</p>
    </fieldset>
  );
}

function HomeSecondaryNav({ onOpenLeaderboard, onOpenHelp, onOpenSettings }: {
  readonly onOpenLeaderboard: () => void;
  readonly onOpenHelp: () => void;
  readonly onOpenSettings: () => void;
}): ReactElement {
  return (
    <nav className="jb-home-secondary" aria-label="Secondary menu">
      <button type="button" className="jb-btn jb-home-sec-btn" onClick={onOpenLeaderboard}><LeaderboardIcon /><span>{HOME_COPY.leaderboard}</span></button>
      <button type="button" className="jb-btn jb-home-sec-btn" onClick={onOpenHelp}><HelpIcon /><span>{HOME_COPY.howToPlay}</span></button>
      <button type="button" className="jb-btn jb-home-sec-btn" onClick={onOpenSettings}><SettingsIcon /><span>{HOME_COPY.settings}</span></button>
    </nav>
  );
}

function NewGameForm(props: {
  readonly nickname: string;
  readonly difficulty: Difficulty;
  readonly nicknameError: string | null;
  readonly starting: boolean;
  readonly savedSummary: SessionRecord | null;
  readonly onNicknameChange: (v: string) => void;
  readonly onDifficultyChange: (d: Difficulty) => void;
  readonly onSubmit: () => void;
  readonly onBackFromDraft: () => void;
}): ReactElement {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {props.savedSummary && (
        <div className="jb-notice">
          <span>Saved: <bdi>{props.savedSummary.run.nickname}</bdi> · {props.savedSummary.run.difficulty} · {props.savedSummary.run.score.toLocaleString('en-GB')}</span>
          <button type="button" className="jb-btn" style={{ minHeight: 40 }} onClick={props.onBackFromDraft}>Back</button>
        </div>
      )}
      <NicknameField value={props.nickname} error={props.nicknameError} onChange={props.onNicknameChange} />
      <DifficultySelector difficulty={props.difficulty} onChange={props.onDifficultyChange} />
      <button type="button" className="jb-btn jb-btn-primary" disabled={props.starting} onClick={props.onSubmit}>
        <PlayIcon /><span>{props.starting ? HOME_COPY.starting : HOME_COPY.play}</span>
      </button>
    </div>
  );
}

function HomeMainBody({ props, draftMode, nicknameError, onStartDraft, onExitDraft, onClearErr, onSubmit }: {
  readonly props: HomeScreenProps;
  readonly draftMode: boolean;
  readonly nicknameError: string | null;
  readonly onStartDraft: () => void;
  readonly onExitDraft: () => void;
  readonly onClearErr: () => void;
  readonly onSubmit: () => void;
}): ReactElement {
  if (props.saved !== null && !draftMode) {
    return <SavedGameSection saved={props.saved} starting={props.starting} onResume={props.onResume} onNewGame={onStartDraft} />;
  }
  return (
    <NewGameForm
      nickname={props.nickname}
      difficulty={props.difficulty}
      nicknameError={nicknameError}
      starting={props.starting}
      savedSummary={draftMode ? props.saved : null}
      onNicknameChange={(v) => { onClearErr(); props.onNicknameChange(v); }}
      onDifficultyChange={props.onDifficultyChange}
      onSubmit={onSubmit}
      onBackFromDraft={onExitDraft}
    />
  );
}

export function HomeScreen(props: HomeScreenProps): ReactElement {
  const [draftMode, setDraftMode] = useState(false);
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const handlePlaySubmit = (): void => {
    const check = normaliseNickname(props.nickname);
    if (!check.ok) { setNicknameError(check.reason === 'too_long' ? HOME_COPY.nicknameTooLong : HOME_COPY.nicknameInvalidChars); return; }
    setNicknameError(null);
    props.onPlay(check.nickname, props.difficulty);
  };
  return (
    <main className="jb-page">
      <header className="jb-brand-block">
        <SmilingBlocksGraphic />
        <h1 className="jb-wordmark"><span className="jb-wordmark-jolly">Jolly</span> <span className="jb-wordmark-blocks">Blocks</span></h1>
        <p className="jb-tagline">{APP_TAGLINE}</p>
      </header>
      <HomeNotices {...props} />
      <HomeMainBody props={props} draftMode={draftMode} nicknameError={nicknameError} onStartDraft={() => { setDraftMode(true); }} onExitDraft={() => { setDraftMode(false); }} onClearErr={() => { setNicknameError(null); }} onSubmit={handlePlaySubmit} />
      {!props.tutorialSeen && props.saved === null && (
        <div className="jb-notice">
          <button type="button" className="jb-btn-danger-text" style={{ color: 'var(--color-brand)' }} onClick={props.onOpenHelp}>{HOME_COPY.firstTimePrompt}</button>
          <button type="button" className="jb-btn-danger-text" style={{ color: 'var(--color-muted)' }} onClick={props.onDismissTutorial}>{HOME_COPY.dismiss}</button>
        </div>
      )}
      <HomeSecondaryNav onOpenLeaderboard={props.onOpenLeaderboard} onOpenHelp={props.onOpenHelp} onOpenSettings={props.onOpenSettings} />
    </main>
  );
}
