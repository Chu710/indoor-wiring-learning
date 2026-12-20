import { practiceDurationSeconds, type Draft, type PracticeRecord } from '../practical/session';
import { practicalQuestions } from '../practical/questions';
import type { ExamResult } from '../theory/exam';
import type { TheoryResult } from '../theory/records';
import type { AgentHistoryEvent } from './agentHistory';

interface ResultsExportData {
  theory: TheoryResult[];
  exams: ExamResult[];
  practical: PracticeRecord[];
}

const practicalNames = {
  'b11-q1-liquid-level': '第一題｜液位控制',
  'b11-q2-internal-wireway-v5': '第二題｜馬達正反轉',
  'b11-q3-motor-fault-alarm': '第三題｜故障警報',
  'b11-q4-alternating-motors': '第四題｜自動交替',
  'b11-q5-elevator': '第五題｜簡易昇降機',
  'b11-q6-proximity-alternating': '第六題｜近接開關交替啟停',
} as const;

function durationLabel(startedAt: number, completedAt: number) {
  const seconds = Math.max(1, Math.round((completedAt - startedAt) / 1000));
  if (seconds < 60) return `${seconds} 秒`;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return remainder === 0 ? `${minutes} 分鐘` : `${minutes} 分 ${remainder} 秒`;
}

function completedAtLabel(value: number) {
  return new Date(value).toLocaleString('zh-TW', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

function csvCell(value: string | number) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function createResultsCsv({ theory, exams, practical }: ResultsExportData) {
  const rows: (string | number)[][] = [[
    '類型', '項目', '完成時間', '成績', '答對題數', '結果',
    '作答時間', '檢查次數', '錯誤次數', '提示次數',
  ]];

  theory.forEach((record) => rows.push([
    '學科', '8 題學科練習', completedAtLabel(record.completedAt),
    `答對 ${record.score} 題（共 ${record.total} 題）`, record.score, '',
    durationLabel(record.startedAt, record.completedAt), '', '', '',
  ]));

  exams.forEach((record) => rows.push([
    '學科', '80 題模擬考', completedAtLabel(record.completedAt),
    `${record.score} 分`, record.correct, record.correct >= 48 ? '及格' : '未及格',
    durationLabel(record.startedAt, record.completedAt), '', '', '',
  ]));

  practical.forEach((record) => rows.push([
    '術科', practicalNames[record.questionId], completedAtLabel(record.completedAt),
    '', '', '完成', durationLabel(0, practiceDurationSeconds(record) * 1000),
    record.checkCount,
    record.errorCounts.danger + record.errorCounts.structure + record.errorCounts.function,
    record.hintCount,
  ]));

  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
}

export function createErrorEventsCsv(sessions: (Draft | PracticeRecord)[]) {
  const rows: (string | number)[][] = [['練習狀態', '題目', '開始時間', '檢查時間', '分段', '錯誤類型', '錯誤區域', '檢查訊息', '端子']];
  for (const session of sessions) {
    const question = practicalQuestions.find((item) => item.id === session.questionId);
    for (const event of session.errorEvents ?? []) {
      const segment = question?.segments.find((item) => item.id === event.segmentId);
      rows.push([
        'completedAt' in session ? '已完成' : '進行中', practicalNames[session.questionId],
        completedAtLabel(session.startedAt), completedAtLabel(event.checkedAt), segment?.title ?? '',
        { danger: '危險', structure: '結構', function: '功能' }[event.kind], event.area, event.message,
        event.terminals.join('、'),
      ]);
    }
  }
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
}

export function createAgentHistoryCsv(events: AgentHistoryEvent[]) {
  const actionName = { planned: '安排練習', started: '開始練習', ended: '結束流程' };
  const outcomeName = { unchanged: '尚無變化', 'needs-work': '需要複習', completed: '已完成' };
  const rows: (string | number)[][] = [['時間', '輪次', '動作', '練習項目', '建議來源', '上一步結果']];
  for (const event of events) rows.push([
    completedAtLabel(event.completedAt), event.round, actionName[event.action], event.title,
    event.source === 'gemini' ? 'Gemini' : event.source === 'rules' ? '網站規則' : '',
    event.outcome ? outcomeName[event.outcome] : '',
  ]);
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
}

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const date = new Date().toLocaleDateString('sv-SE');
  link.href = url;
  link.download = `${filename}-${date}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function downloadResultsCsv(csv: string) { downloadCsv(csv, '室內配線學習成果'); }
export function downloadErrorEventsCsv(csv: string) { downloadCsv(csv, '室內配線錯誤明細'); }
export function downloadAgentHistoryCsv(csv: string) { downloadCsv(csv, '室內配線助教歷程'); }
