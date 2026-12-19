import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import type { Difficulty } from '../../game/model.ts';
import { DIFFICULTY_ORDER, RULES_VERSION } from '../../game/rules.ts';
import { DISPLAY_SCORES_LIMIT, type RunRepository, type ScoreRecord } from '../../storage/types.ts';
import { normaliseNickname } from '../../storage/ranking.ts';
import { LEADERBOARD_COPY } from '../../content/en-GB.ts';
import { BackIcon, CheckIcon } from '../../components/Icons.tsx';

export interface LocalLeaderboardProps {
  readonly repo: RunRepository;
  readonly initialDifficulty: Difficulty;
  readonly currentNickname: string;
  readonly onBack: () => void;
}

function LeaderboardTabs({ difficulty, onSelect }: { readonly difficulty: Difficulty; readonly onSelect: (d: Difficulty) => void }): ReactElement {
  return (
    <div className="jb-diff-grid" role="tablist" aria-label="Difficulty leaderboard filter">
      {DIFFICULTY_ORDER.map((diff) => {
        const active = diff === difficulty;
        return (
          <button key={diff} type="button" role="tab" aria-selected={active} className={`jb-btn jb-diff-btn ${active ? 'jb-btn-selected' : ''}`} onClick={() => { onSelect(diff); }}>
            {active && <CheckIcon size={14} />}<span>{diff}</span>
          </button>
        );
      })}
    </div>
  );
}

function ScoreTable({ rows, currentKey }: { readonly rows: readonly ScoreRecord[]; readonly currentKey: string }): ReactElement {
  return (
    <table className="jb-table">
      <thead>
        <tr>
          <th>{LEADERBOARD_COPY.rank}</th>
          <th>{LEADERBOARD_COPY.player}</th>
          <th className="num">{LEADERBOARD_COPY.bestScore}</th>
          <th className="num">{LEADERBOARD_COPY.lines}</th>
          <th className="num">{LEADERBOARD_COPY.level}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((entry, idx) => {
          const isYou = entry.nicknameKey === currentKey;
          return (
            <tr key={entry.nicknameKey} className={isYou ? 'jb-row-you' : undefined}>
              <td className="tabular-nums">{idx + 1}</td>
              <td className="jb-player-cell"><bdi>{entry.nickname}</bdi>{isYou && <span className="jb-you-tag">{LEADERBOARD_COPY.you}</span>}</td>
              <td className="num tabular-nums">{entry.score.toLocaleString('en-GB')}</td>
              <td className="num tabular-nums">{entry.lines}</td>
              <td className="num tabular-nums">{entry.level}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function LeaderboardBody({ loading, loadError, top20, currentKey, onRetry }: {
  readonly loading: boolean;
  readonly loadError: boolean;
  readonly top20: readonly ScoreRecord[];
  readonly currentKey: string;
  readonly onRetry: () => void;
}): ReactElement {
  if (loadError) {
    return (
      <div style={{ padding: 16, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
        <p className="jb-field-error">{LEADERBOARD_COPY.loadError}</p>
        <button type="button" className="jb-btn jb-btn-primary" onClick={onRetry}>{LEADERBOARD_COPY.retry}</button>
      </div>
    );
  }
  if (loading) return <p className="jb-field-hint" style={{ textAlign: 'center', padding: 16 }}>Loading...</p>;
  if (top20.length === 0) return <p className="jb-field-hint" style={{ textAlign: 'center', padding: 20 }}>{LEADERBOARD_COPY.empty}</p>;
  return <ScoreTable rows={top20} currentKey={currentKey} />;
}

function useLeaderboardData(repo: RunRepository, difficulty: Difficulty): {
  readonly records: readonly ScoreRecord[];
  readonly loading: boolean;
  readonly loadError: boolean;
  readonly reload: () => void;
} {
  const [records, setRecords] = useState<readonly ScoreRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const reqSeqRef = useRef(0);
  const load = useCallback((): void => {
    const seq = reqSeqRef.current + 1;
    reqSeqRef.current = seq;
    setLoading(true);
    setLoadError(false);
    setRecords([]);
    void repo.listBest(RULES_VERSION, difficulty).then((outcome) => {
      if (reqSeqRef.current !== seq) return;
      setLoading(false);
      if (outcome.ok) setRecords(outcome.value);
      else setLoadError(true);
    });
  }, [repo, difficulty]);
  useEffect(() => { load(); }, [load]);
  return { records, loading, loadError, reload: load };
}

function OutsideTop20Card({ rank, entry }: { readonly rank: number; readonly entry: ScoreRecord }): ReactElement {
  return (
    <section className="jb-card" style={{ padding: '12px 14px' }}>
      <span className="jb-stat-label">{LEADERBOARD_COPY.yourBest}</span>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <strong>#{rank} · <bdi>{entry.nickname}</bdi></strong>
        <span className="tabular-nums">{entry.score.toLocaleString('en-GB')}</span>
      </div>
    </section>
  );
}

export function LocalLeaderboard({ repo, initialDifficulty, currentNickname, onBack }: LocalLeaderboardProps): ReactElement {
  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);
  const { records, loading, loadError, reload } = useLeaderboardData(repo, difficulty);
  const norm = normaliseNickname(currentNickname);
  const currentKey = norm.ok ? norm.nicknameKey : 'player';
  const playerIdx = records.findIndex((r) => r.nicknameKey === currentKey);
  const outsideTop20 = playerIdx >= DISPLAY_SCORES_LIMIT ? records[playerIdx] : null;
  return (
    <main className="jb-page jb-page-wide">
      <header className="jb-page-header">
        <button type="button" className="jb-btn" style={{ padding: 10 }} aria-label={LEADERBOARD_COPY.back} onClick={onBack}><BackIcon /></button>
        <h1>{LEADERBOARD_COPY.title}</h1>
        <span className="jb-header-spacer" aria-hidden="true" />
      </header>
      <p className="jb-field-hint" style={{ textAlign: 'center' }}>{repo.mode === 'memory' ? LEADERBOARD_COPY.subtitleMemory : LEADERBOARD_COPY.subtitleBrowser}</p>
      <LeaderboardTabs difficulty={difficulty} onSelect={setDifficulty} />
      <section className="jb-card jb-table-card" aria-live="polite">
        <LeaderboardBody loading={loading} loadError={loadError} top20={records.slice(0, DISPLAY_SCORES_LIMIT)} currentKey={currentKey} onRetry={reload} />
      </section>
      {outsideTop20 && <OutsideTop20Card rank={playerIdx + 1} entry={outsideTop20} />}
      <p className="jb-field-hint" style={{ textAlign: 'center' }}>{LEADERBOARD_COPY.footer}</p>
    </main>
  );
}
