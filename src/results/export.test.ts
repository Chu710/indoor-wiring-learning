import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PracticeRecord } from '../practical/session';
import type { ExamResult } from '../theory/exam';
import type { TheoryResult } from '../theory/records';
import { createAgentHistoryCsv, createErrorEventsCsv, createResultsCsv, downloadResultsCsv } from './export';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('學習成果 CSV', () => {
  it('助教歷程匯出包含輪次、來源及結果', () => {
    const csv = createAgentHistoryCsv([{
      id: 'event-1', completedAt: 1_000, action: 'planned', round: 2,
      title: '複習學科', source: 'gemini', outcome: 'needs-work',
    }]);
    expect(csv).toContain('時間,輪次,動作,練習項目,建議來源,上一步結果');
    expect(csv).toContain('2,安排練習,複習學科,Gemini,需要複習');
  });
  it('匯出有實際接線嘗試的錯誤明細與分段', () => {
    const csv = createErrorEventsCsv([{
      questionId: 'b11-q2-internal-wireway-v5', startedAt: 1_000, wires: [], positions: {}, checkCount: 1,
      errorCounts: { danger: 1, structure: 0, function: 0 }, hintCount: 0,
      errorEvents: [{ checkedAt: 2_000, segmentId: null, kind: 'danger', area: '電源與接地', message: '電源兩側短接，禁止通電', terminals: ['nfb.T1', 'nfb.T2'] }],
    }]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('練習狀態,題目,開始時間,檢查時間,分段,錯誤類型,錯誤區域,檢查訊息,端子');
    expect(csv).toContain('進行中,第二題｜馬達正反轉');
    expect(csv).toContain('危險,電源與接地');
    expect(csv).toContain('nfb.T1、nfb.T2');
  });

  it('匯出學科、模擬考與術科的完整紀錄', () => {
    const theory: TheoryResult[] = [{
      source: '007003A13', startedAt: 1_000, completedAt: 61_000,
      answers: Array(8).fill(0), score: 7, total: 8,
    }];
    const exams: ExamResult[] = [{
      startedAt: 100_000, completedAt: 700_000, questionIndex: 79,
      answers: Array(80).fill(0), correct: 52, score: 65, timedOut: false,
    }];
    const practical: PracticeRecord[] = [{
      questionId: 'b11-q1-liquid-level', startedAt: 10_000, completedAt: 130_000,
      completed: true, wires: [], positions: {}, checkCount: 3,
      errorCounts: { danger: 1, structure: 2, function: 0 }, hintCount: 2,
      simulationResults: ['manual', 'auto'],
    }, {
      questionId: 'b11-q3-motor-fault-alarm', startedAt: 20_000, completedAt: 260_000,
      completed: true, wires: [], positions: {}, checkCount: 2,
      errorCounts: { danger: 0, structure: 0, function: 1 }, hintCount: 3,
      simulationResults: ['start', 'stop', 'trip', 'silence', 'reset'],
    }, {
      questionId: 'b11-q4-alternating-motors', startedAt: 30_000, completedAt: 330_000,
      completed: true, wires: [], positions: {}, checkCount: 1,
      errorCounts: { danger: 0, structure: 0, function: 0 }, hintCount: 0,
      simulationResults: ['start', 'alternate-to-M2', 'alternate-to-M1'],
    }, {
      questionId: 'b11-q5-elevator', startedAt: 40_000, completedAt: 400_000,
      completed: true, wires: [], positions: {}, checkCount: 1,
      errorCounts: { danger: 0, structure: 0, function: 0 }, hintCount: 0,
      simulationResults: ['arm', 'up', 'reach2'],
    }, {
      questionId: 'b11-q6-proximity-alternating', startedAt: 50_000, completedAt: 450_000,
      completed: true, wires: [], positions: {}, checkCount: 1,
      errorCounts: { danger: 0, structure: 0, function: 0 }, hintCount: 0,
      simulationResults: ['cos-on', 'pc-start', 'pc-stop'],
    }];

    const csv = createResultsCsv({ theory, exams, practical });

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('類型,項目,完成時間,成績,答對題數,結果,作答時間,檢查次數,錯誤次數,提示次數');
    expect(csv).toContain('學科,8 題學科練習');
    expect(csv).toContain('答對 7 題（共 8 題）,7');
    expect(csv).not.toContain('7 / 8');
    expect(csv).toContain('學科,80 題模擬考');
    expect(csv).toContain('65 分,52,及格');
    expect(csv).toContain('術科,第一題｜液位控制');
    expect(csv).toContain('術科,第三題｜故障警報');
    expect(csv).toContain('術科,第四題｜自動交替');
    expect(csv).toContain('術科,第五題｜簡易昇降機');
    expect(csv).toContain('術科,第六題｜近接開關交替啟停');
    expect(csv).toContain('完成,2 分鐘,3,3,2');
  });

  it('沒有紀錄時只輸出標題列', () => {
    const csv = createResultsCsv({ theory: [], exams: [], practical: [] });
    expect(csv.trim().split('\r\n')).toHaveLength(1);
  });

  it('術科匯出使用實際練習秒數，不計入離線時間', () => {
    const practical: PracticeRecord[] = [{
      questionId: 'b11-q1-liquid-level', startedAt: 1_000, completedAt: 864_001_000,
      elapsedSeconds: 42, completed: true, wires: [], positions: {}, checkCount: 1,
      errorCounts: { danger: 0, structure: 0, function: 0 }, hintCount: 0,
      simulationResults: ['start'],
    }];
    expect(createResultsCsv({ theory: [], exams: [], practical })).toContain('完成,42 秒,1,0,0');
  });

  it('用可辨識的檔名下載 CSV 並釋放暫存網址', () => {
    const createObjectURL = vi.fn(() => 'blob:results');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    downloadResultsCsv('\uFEFF類型,項目');

    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:results');
  });
});
