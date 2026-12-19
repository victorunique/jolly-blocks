import type { Difficulty } from '../game/model.ts';
import { RULES_VERSION } from '../game/rules.ts';
import { normaliseNickname } from '../storage/ranking.ts';
import type { RunRepository } from '../storage/types.ts';

export function createRandomId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
}

export function createRandomSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] || 1;
  }
  return Math.max(1, Math.floor(Math.random() * 0xffffffff));
}

export async function fetchPersonalBest(
  repo: RunRepository,
  nickname: string,
  difficulty: Difficulty,
): Promise<number | null> {
  const norm = normaliseNickname(nickname);
  const key = norm.ok ? norm.nicknameKey : 'player';
  const res = await repo.listBest(RULES_VERSION, difficulty);
  if (!res.ok) return null;
  const match = res.value.find((r) => r.nicknameKey === key);
  return match ? match.score : null;
}
