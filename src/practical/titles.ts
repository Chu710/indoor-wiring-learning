import type { PracticalQuestionId } from './types';

export const questionNames = {
  'b11-q1-liquid-level': '第一題｜液位控制',
  'b11-q2-internal-wireway-v5': '第二題｜馬達正反轉',
  'b11-q3-motor-fault-alarm': '第三題｜故障警報',
  'b11-q4-alternating-motors': '第四題｜自動交替',
  'b11-q5-elevator': '第五題｜簡易昇降機',
  'b11-q6-proximity-alternating': '第六題｜近接開關交替啟停',
  'b11-q7-power-transfer': '第七題｜電源自動切換',
} as const satisfies Record<PracticalQuestionId, string>;

export const questionIds = Object.keys(questionNames) as PracticalQuestionId[];
