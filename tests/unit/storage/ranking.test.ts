import { describe, expect, it } from 'vitest';
import {
  compareScoreRecords,
  createScoreRecord,
  mergeScorePartition,
  normaliseNickname,
} from '../../../src/storage/ranking.ts';
import type { ScoreRecord } from '../../../src/storage/types.ts';

function rec(
  nickname: string,
  score: number,
  lines: number,
  completedAt = '2026-12-18T12:00:00.000Z',
  runId = 'run-1',
): ScoreRecord {
  return createScoreRecord(
    {
      runId,
      rulesVersion: 1,
      nickname,
      difficulty: 'Normal',
      score,
      lines,
      activeElapsedMs: 10_000,
      reason: 'SPAWN_BLOCKED',
    },
    completedAt,
  );
}

describe('nickname normalisation and ranking (AC16, AC30)', () => {
  it('normalises blank, Unicode NFC, Chinese, case-insensitive keys, and rejects invalid/overlong', () => {
    expect(normaliseNickname('   ')).toEqual({ ok: true, nickname: 'Player', nicknameKey: 'player' });
    expect(normaliseNickname('  Alex  ')).toEqual({ ok: true, nickname: 'Alex', nicknameKey: 'alex' });
    expect(normaliseNickname('小明')).toEqual({ ok: true, nickname: '小明', nicknameKey: '小明' });

    // Combining e + acute normalises to single code point NFC
    const decomposed = 'Cafe\u0301';
    const norm = normaliseNickname(decomposed);
    expect(norm.ok).toBe(true);
    if (norm.ok) {
      expect(Array.from(norm.nickname).length).toBe(4);
      expect(norm.nicknameKey).toBe('café');
    }

    expect(normaliseNickname('12345678901234567890')).toMatchObject({ ok: true });
    expect(normaliseNickname('123456789012345678901')).toEqual({ ok: false, reason: 'too_long' });
    expect(normaliseNickname('bad\u0007name')).toEqual({ ok: false, reason: 'invalid_chars' });
  });

  it('sorts stably by score desc, lines desc, completedAt asc, runId ASCII asc', () => {
    const a = rec('A', 500, 10, '2026-12-18T12:00:01.000Z', 'r2');
    const b = rec('B', 500, 12, '2026-12-18T12:00:05.000Z', 'r3');
    const c = rec('C', 500, 10, '2026-12-18T12:00:00.000Z', 'r4');
    const d = rec('D', 500, 10, '2026-12-18T12:00:00.000Z', 'r1');
    const sorted = [a, b, c, d].sort(compareScoreRecords);
    expect(sorted.map((x) => x.nickname)).toEqual(['B', 'D', 'C', 'A']);
  });

  it('keeps best per nickname, updates on higher lines with equal score without newBest, and trims to 100', () => {
    const existing = [rec('Alex', 1000, 10, '2026-12-18T12:00:00.000Z', 'r1')];

    // Worse score is ignored
    const worse = mergeScorePartition(existing, rec('alex', 800, 20, '2026-12-18T12:05:00.000Z', 'r2'));
    expect(worse.retained).toBe(false);
    expect(worse.newBest).toBe(false);
    expect(worse.kept[0]?.score).toBe(1000);

    // Equal score + equal lines keeps original record
    const equalLines = mergeScorePartition(existing, rec('Alex', 1000, 10, '2026-12-18T12:05:30.000Z', 'r2b'));
    expect(equalLines.retained).toBe(false);
    expect(equalLines.newBest).toBe(false);
    expect(equalLines.kept.length).toBe(1);
    expect(equalLines.kept[0]?.runId).toBe('r1');

    // Equal score + higher lines replaces record without duplicating nickname, newBest is false
    const moreLines = mergeScorePartition(existing, rec('ALEX', 1000, 15, '2026-12-18T12:06:00.000Z', 'r3'));
    expect(moreLines.retained).toBe(true);
    expect(moreLines.newBest).toBe(false);
    expect(moreLines.kept.length).toBe(1);
    expect(moreLines.kept[0]?.lines).toBe(15);

    // Strictly higher score sets newBest true
    const higher = mergeScorePartition(existing, rec('Alex', 1200, 11, '2026-12-18T12:07:00.000Z', 'r4'));
    expect(higher.retained).toBe(true);
    expect(higher.newBest).toBe(true);
    expect(higher.rank).toBe(1);

    // 101st lower player is excluded and trimmed
    const full100: ScoreRecord[] = [];
    for (let i = 1; i <= 100; i++) {
      full100.push(rec(`P${String(i)}`, 1000 + i * 10, 5, '2026-12-18T12:00:00.000Z', `run-${String(i)}`));
    }
    const outside = mergeScorePartition(full100, rec('Latecomer', 100, 1, '2026-12-18T13:00:00.000Z', 'run-101'));
    expect(outside.retained).toBe(false);
    expect(outside.newBest).toBe(false);
    expect(outside.rank).toBeNull();
    expect(outside.kept.length).toBe(100);
    expect(outside.removedKeys).toEqual(['latecomer']);
  });
});
