import { practicalQuestions } from '../practical/questions';
import { loadQuestionDraft, loadQuestionRecords, type Draft, type PracticeRecord } from '../practical/session';
import type { PracticalQuestionId } from '../practical/types';
import { examQuestions, loadExamResults, type ExamResult } from '../theory/exam';
import { motorTheoryQuestions } from '../theory/questions';
import { loadTheoryResults, type TheoryResult } from '../theory/records';

export interface LearningRecommendation {
  kind: 'practical' | 'theory' | 'exam';
  title: string;
  reason: string;
  action: string;
  questionId?: PracticalQuestionId;
  evidence: number;
}

export function recommendPractical(sessions: (Draft | PracticeRecord)[]): LearningRecommendation | null {
  const groups = new Map<string, { questionId: PracticalQuestionId; segmentId: string | null; area: string; count: number; score: number; last: number }>();
  for (const session of sessions) for (const event of session.errorEvents ?? []) {
    const key = [session.questionId, event.segmentId ?? '', event.area].join('|');
    const current = groups.get(key) ?? { questionId: session.questionId, segmentId: event.segmentId, area: event.area, count: 0, score: 0, last: 0 };
    current.count += 1;
    current.score += event.kind === 'danger' ? 3 : 1;
    current.last = Math.max(current.last, event.checkedAt);
    groups.set(key, current);
  }
  const top = [...groups.values()].sort((a, b) => b.score - a.score || b.last - a.last)[0];
  if (!top) return null;
  const question = practicalQuestions.find((item) => item.id === top.questionId);
  if (!question) return null;
  const segment = question.segments.find((item) => item.id === top.segmentId);
  const focus = segment ? `${segment.title}（${top.area}）` : top.area;
  return {
    kind: 'practical', questionId: top.questionId, title: `重練第${question.number}題：${focus}`,
    reason: `這個位置在接線檢查中出現 ${top.count} 次問題。建議先對照官方圖面核對端子，再完成該段接線與模擬測試。`,
    action: `前往第${question.number}題`, evidence: top.count,
  };
}

export function recommendTheory(results: TheoryResult[]): LearningRecommendation | null {
  const counts = new Map<number, number>();
  for (const result of results.slice(-5)) {
    if (result.answers.length !== motorTheoryQuestions.length) continue;
    motorTheoryQuestions.forEach((question, index) => {
      if (result.answers[index] !== question.answer) counts.set(index, (counts.get(index) ?? 0) + 1);
    });
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (!top) return null;
  const question = motorTheoryQuestions[top[0]];
  return { kind: 'theory', title: `複習學科題庫第 ${question.sourceNumber} 題`, reason: `最近的 8 題練習中答錯 ${top[1]} 次。先閱讀題目解析，再重練 8 題確認理解。`, action: '前往學科練習', evidence: top[1] };
}

export function recommendExam(results: ExamResult[]): LearningRecommendation | null {
  const counts = new Map<number, number>();
  for (const result of results.slice(-5)) examQuestions.forEach((question, index) => {
    if (result.answers[index] !== question.answer) counts.set(index, (counts.get(index) ?? 0) + 1);
  });
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (!top) return null;
  const question = examQuestions[top[0]];
  return { kind: 'exam', title: `複習模擬考第 ${top[0] + 1} 題`, reason: `最近的模擬考中答錯 ${top[1]} 次（官方題號 ${question.sourceNumber}）。對照原題與解析後，再進行模擬考。`, action: '前往 80 題模擬考', evidence: top[1] };
}

export function priorityRecommendation(storage: Storage): LearningRecommendation | null {
  const sessions = practicalQuestions.flatMap((question) => [
    ...loadQuestionRecords(storage, question.id),
    loadQuestionDraft(storage, question.id),
  ]).filter((session): session is Draft | PracticeRecord => session !== null);
  const options = [
    recommendPractical(sessions),
    recommendTheory(loadTheoryResults(storage)),
    recommendExam(loadExamResults(storage)),
  ].filter((item): item is LearningRecommendation => item !== null);
  return options.sort((a, b) => b.evidence - a.evidence)[0] ?? null;
}
