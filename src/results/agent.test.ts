import { beforeEach, describe, expect, it } from 'vitest';
import { appendQuestionRecord, saveQuestionDraft } from '../practical/session';
import { appendTheoryResult } from '../theory/records';
import { motorTheoryQuestions } from '../theory/questions';
import { agentOptions, assessProgress, progressSnapshot } from './agent';
import type { LearningRecommendation } from './recommend';

beforeEach(() => window.localStorage.clear());

describe('學習助教流程', () => {
  it('沒有紀錄時先安排 8 題入門練習', () => {
    expect(agentOptions(window.localStorage)[0].kind).toBe('theory');
  });

  it('接線檢查後能發現新問題，完成後能確認進步', () => {
    const storage = window.localStorage;
    const id = 'b11-q2-internal-wireway-v5';
    const target: LearningRecommendation = { kind: 'practical', questionId: id, title: '第二題', reason: '接線錯誤', action: '前往第二題', evidence: 1 };
    const baseline = progressSnapshot(storage, target);
    saveQuestionDraft(storage, {
      questionId: id, startedAt: 1, wires: [], positions: {}, checkCount: 1,
      errorCounts: { danger: 0, structure: 1, function: 0 }, hintCount: 0,
      errorEvents: [{ checkedAt: 2, segmentId: null, kind: 'structure', area: '控制迴路', message: '接線錯誤', terminals: [] }],
    });
    expect(assessProgress(storage, target, baseline)).toBe('needs-work');
    appendQuestionRecord(storage, {
      questionId: id, startedAt: 1, completedAt: 3, completed: true,
      wires: [], positions: {}, checkCount: 1,
      errorCounts: { danger: 0, structure: 1, function: 0 }, hintCount: 0,
      simulationResults: [],
    });
    expect(assessProgress(storage, target, baseline)).toBe('completed');
  });

  it('學科滿分後不再重複安排已完成的類型', () => {
    const storage = window.localStorage;
    const target = { kind: 'theory' as const, title: '8 題練習', reason: '入門', action: '前往學科練習', evidence: 0 };
    const baseline = progressSnapshot(storage, target);
    appendTheoryResult(storage, {
      source: '007003A13', startedAt: 1, completedAt: 2,
      answers: motorTheoryQuestions.map((question) => question.answer), score: 8, total: 8,
    });
    expect(assessProgress(storage, target, baseline)).toBe('completed');
    expect(agentOptions(storage, 'theory')).toEqual([]);
  });
});
