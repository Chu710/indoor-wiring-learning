import { describe, expect, it } from 'vitest';
import { recommendPractical, recommendTheory } from './recommend';
import type { Draft } from '../practical/session';
import { motorTheoryQuestions } from '../theory/questions';

describe('練習推薦', () => {
  it('依術科重複錯誤推薦題目與分段', () => {
    const draft: Draft = {
      questionId: 'b11-q2-internal-wireway-v5', startedAt: 1, wires: [], positions: {}, checkCount: 2,
      errorCounts: { danger: 0, structure: 0, function: 2 }, hintCount: 0,
      errorEvents: [1, 2].map((checkedAt) => ({ checkedAt, segmentId: null, kind: 'function' as const, area: '正反轉控制', message: '控制迴路尚未完整', terminals: ['mcf.A1'] })),
    };
    const result = recommendPractical([draft]);
    expect(result?.questionId).toBe('b11-q2-internal-wireway-v5');
    expect(result?.reason).toContain('2 次');
  });

  it('依最近學科錯題推薦複習', () => {
    const answers = motorTheoryQuestions.map((question) => question.answer);
    answers[3] = (answers[3] + 1) % 4;
    const result = recommendTheory([{ source: '007003A13', startedAt: 1, completedAt: 2, answers, score: 7, total: 8 }]);
    expect(result?.title).toContain(String(motorTheoryQuestions[3].sourceNumber));
  });
});
