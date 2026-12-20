import { practicalQuestions } from '../practical/questions';
import { loadQuestionDraft, loadQuestionRecords } from '../practical/session';
import { loadExamResults } from '../theory/exam';
import { loadTheoryResults } from '../theory/records';
import { recommendExam, recommendPractical, recommendTheory, type LearningRecommendation } from './recommend';
import { agentSessionKey } from './agentSessionKey';

export type AgentOutcome = 'unchanged' | 'needs-work' | 'completed';
export interface ProgressSnapshot { completedCount: number; checkCount: number; latestScore: number | null }
export interface AgentSession {
  phase: 'planned' | 'practicing' | 'complete';
  round: number;
  target: LearningRecommendation | null;
  baseline: ProgressSnapshot | null;
  guidance: string;
  source: 'gemini' | 'rules';
  lastOutcome: AgentOutcome | null;
}

const defaultTarget: LearningRecommendation = {
  kind: 'theory', title: '先做 8 題學科入門練習',
  reason: '目前沒有錯題紀錄。先完成一輪練習，助教才能依結果安排下一步。',
  action: '前往學科練習', evidence: 0,
};

export function agentOptions(storage: Storage, completedKind?: LearningRecommendation['kind']): LearningRecommendation[] {
  const sessions = practicalQuestions.flatMap((question) => [
    ...loadQuestionRecords(storage, question.id), loadQuestionDraft(storage, question.id),
  ]).filter((session) => session !== null);
  const options = [
    recommendPractical(sessions), recommendTheory(loadTheoryResults(storage)), recommendExam(loadExamResults(storage)),
  ].filter((item): item is LearningRecommendation => item !== null && item.kind !== completedKind)
    .sort((a, b) => b.evidence - a.evidence);
  return options.length ? options : completedKind ? [] : [defaultTarget];
}

export function progressSnapshot(storage: Storage, target: LearningRecommendation): ProgressSnapshot {
  if (target.kind === 'theory') {
    const results = loadTheoryResults(storage);
    return { completedCount: results.length, checkCount: 0, latestScore: results.at(-1)?.score ?? null };
  }
  if (target.kind === 'exam') {
    const results = loadExamResults(storage);
    return { completedCount: results.length, checkCount: 0, latestScore: results.at(-1)?.score ?? null };
  }
  if (!target.questionId) return { completedCount: 0, checkCount: 0, latestScore: null };
  const records = loadQuestionRecords(storage, target.questionId);
  const draft = loadQuestionDraft(storage, target.questionId);
  return {
    completedCount: records.length,
    checkCount: records.reduce((total, record) => total + record.checkCount, 0) + (draft?.checkCount ?? 0),
    latestScore: null,
  };
}

export function assessProgress(storage: Storage, target: LearningRecommendation, baseline: ProgressSnapshot): AgentOutcome {
  const current = progressSnapshot(storage, target);
  if (current.completedCount > baseline.completedCount) {
    if (target.kind === 'practical') return 'completed';
    if (target.kind === 'theory' && current.latestScore === 8) return 'completed';
    if (target.kind === 'exam' && current.latestScore !== null && current.latestScore >= 60) return 'completed';
    return 'needs-work';
  }
  return current.checkCount > baseline.checkCount ? 'needs-work' : 'unchanged';
}

export function loadAgentSession(storage: Storage): AgentSession | null {
  try {
    const value: unknown = JSON.parse(storage.getItem(agentSessionKey) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    const session = value as Partial<AgentSession>;
    if (!['planned', 'practicing', 'complete'].includes(session.phase ?? '') || !Number.isInteger(session.round) || session.round! < 1 || typeof session.guidance !== 'string' || !['gemini', 'rules'].includes(session.source ?? '') || !(session.lastOutcome === null || ['unchanged', 'needs-work', 'completed'].includes(session.lastOutcome ?? ''))) return null;
    if (session.phase !== 'complete' && (!session.target || !['practical', 'theory', 'exam'].includes(session.target.kind) || typeof session.target.title !== 'string' || typeof session.target.reason !== 'string' || typeof session.target.action !== 'string')) return null;
    if (session.phase === 'practicing' && (!session.baseline || !Number.isFinite(session.baseline.completedCount) || !Number.isFinite(session.baseline.checkCount))) return null;
    return session as AgentSession;
  } catch { return null; }
}

export function saveAgentSession(storage: Storage, session: AgentSession): void {
  try { storage.setItem(agentSessionKey, JSON.stringify(session)); } catch { /* browser storage may be unavailable */ }
}

export function clearAgentSession(storage: Storage): void {
  try { storage.setItem(agentSessionKey, 'null'); } catch { /* browser storage may be unavailable */ }
}
