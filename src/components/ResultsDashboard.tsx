import { useState } from 'react';
import { getBrowserStorage } from '../b11/session';
import { loadQuestionDraft, loadQuestionRecords, practiceDurationSeconds, type PracticeRecord } from '../practical/session';
import type { PracticalQuestionId } from '../practical/types';
import { loadExamResults } from '../theory/exam';
import { loadTheoryResults } from '../theory/records';
import { createErrorEventsCsv, createResultsCsv, downloadErrorEventsCsv, downloadResultsCsv } from '../results/export';
import { recommendExam, recommendPractical, recommendTheory, type LearningRecommendation } from '../results/recommend';
import { LearningAgent } from './LearningAgent';

const questionNames = {
  'b11-q1-liquid-level': '第一題｜液位控制',
  'b11-q2-internal-wireway-v5': '第二題｜馬達正反轉',
  'b11-q3-motor-fault-alarm': '第三題｜故障警報',
  'b11-q4-alternating-motors': '第四題｜自動交替',
  'b11-q5-elevator': '第五題｜簡易昇降機',
  'b11-q6-proximity-alternating': '第六題｜近接開關交替啟停',
} as const;

const aiEndpoint = import.meta.env.VITE_PUBLIC_AI_ENDPOINT?.trim() || (import.meta.env.DEV
  ? 'http://127.0.0.1:8787/explain'
  : 'https://indoor-wiring-gemini.indoor-wiring-learning.workers.dev/explain');
const agentEndpoint = import.meta.env.VITE_PUBLIC_AI_ENDPOINT?.trim().replace(/\/explain$/, '/agent/plan')
  || 'https://indoor-wiring-gemini.indoor-wiring-learning.workers.dev/agent/plan';
const demoRecommendation: LearningRecommendation = {
  kind: 'practical',
  title: '示範：複習第二題的正反轉互鎖',
  reason: '這是展示用範例，沒有代表使用者真的答錯；請說明互鎖觀念並提醒核對官方圖面。',
  action: '前往第二題',
  questionId: 'b11-q2-internal-wireway-v5',
  evidence: 0,
};

function durationLabel(startedAt: number, completedAt: number) {
  const seconds = Math.max(1, Math.round((completedAt - startedAt) / 1000));
  if (seconds < 60) return `${seconds} 秒`;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return remainder === 0 ? `${minutes} 分鐘` : `${minutes} 分 ${remainder} 秒`;
}

function practicalErrors(record: PracticeRecord) {
  return record.errorCounts.danger + record.errorCounts.structure + record.errorCounts.function;
}

export function ResultsDashboard({ cloudAccount = false, onOpenPractical, onOpenTheory, onOpenExam }: { cloudAccount?: boolean; onOpenPractical?: (id: PracticalQuestionId) => void; onOpenTheory?: () => void; onOpenExam?: () => void }) {
  const [storage] = useState(() => getBrowserStorage(() => window.localStorage));
  const [explanation, setExplanation] = useState<Record<string, string>>({});
  const [loadingExplanation, setLoadingExplanation] = useState<string | null>(null);
  const theory = storage ? loadTheoryResults(storage) : [];
  const exams = storage ? loadExamResults(storage) : [];
  const first = storage ? loadQuestionRecords(storage, 'b11-q1-liquid-level') : [];
  const second = storage ? loadQuestionRecords(storage, 'b11-q2-internal-wireway-v5') : [];
  const third = storage ? loadQuestionRecords(storage, 'b11-q3-motor-fault-alarm') : [];
  const fourth = storage ? loadQuestionRecords(storage, 'b11-q4-alternating-motors') : [];
  const fifth = storage ? loadQuestionRecords(storage, 'b11-q5-elevator') : [];
  const sixth = storage ? loadQuestionRecords(storage, 'b11-q6-proximity-alternating') : [];
  const practical = [...first, ...second, ...third, ...fourth, ...fifth, ...sixth].sort((a, b) => b.completedAt - a.completedAt);
  const bestTheory = theory.length ? Math.max(...theory.map((item) => item.score)) : null;
  const bestExam = exams.length ? Math.max(...exams.map((item) => item.score)) : null;
  const passedExams = exams.filter((item) => item.correct >= 48).length;
  const hasResults = theory.length + exams.length + practical.length > 0;
  const drafts = storage ? (Object.keys(questionNames) as PracticalQuestionId[]).map((id) => loadQuestionDraft(storage, id)).filter((draft) => draft !== null) : [];
  const practicalSessions = [...practical, ...drafts];
  const hasErrorEvents = practicalSessions.some((session) => (session.errorEvents?.length ?? 0) > 0);
  const recommendations = [recommendPractical(practicalSessions), recommendTheory(theory), recommendExam(exams)].filter((item): item is LearningRecommendation => item !== null);
  const openRecommendation = (item: LearningRecommendation) => {
    if (item.kind === 'practical' && item.questionId) onOpenPractical?.(item.questionId);
    if (item.kind === 'theory') onOpenTheory?.();
    if (item.kind === 'exam') onOpenExam?.();
  };
  const explainRecommendation = async (item: LearningRecommendation) => {
    setLoadingExplanation(item.kind);
    try {
      const response = await fetch(aiEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: item.title, reason: item.reason }) });
      const data: { explanation?: string; error?: string } = await response.json();
      setExplanation((current) => ({ ...current, [item.kind]: response.ok ? data.explanation ?? '未取得說明' : data.error ?? '無法取得說明' }));
    } catch {
      setExplanation((current) => ({ ...current, [item.kind]: 'AI 教學服務暫時無法連線，請稍後再試。推薦練習仍可正常使用。' }));
    } finally { setLoadingExplanation(null); }
  };

  const exportResults = () => {
    if (!hasResults) return;
    downloadResultsCsv(createResultsCsv({ theory, exams, practical }));
  };

  const practicalSummary = (records: PracticeRecord[]) => {
    if (!records.length) return '尚未完成';
    const fastest = Math.min(...records.map((item) => practiceDurationSeconds(item)));
    return `最快 ${durationLabel(0, fastest * 1000)}｜完成 ${records.length} 次`;
  };

  return <section className="results-page" aria-label="學習成果">
    <div className="results-intro">
      <div className="results-intro-copy">
        <p className="eyebrow">室內配線丙級｜{cloudAccount ? '帳號學習紀錄' : '本機學習紀錄'}</p>
        <h2>學習成果總覽</h2>
        <p>集中查看學科成績與術科練習表現。{cloudAccount ? '目前已登入 Google 帳號，紀錄會同步到帳號，方便跨裝置查看。' : '資料只保存在這台裝置的瀏覽器中；登入後可將新紀錄同步到帳號。'}</p>
      </div>
      <div className="results-export">
        <button type="button" className="primary" disabled={!hasResults || !storage} onClick={exportResults}>匯出學習成果 CSV</button>
        <button type="button" disabled={!hasErrorEvents || !storage} onClick={() => downloadErrorEventsCsv(createErrorEventsCsv(practicalSessions))}>匯出術科錯誤明細 CSV</button>
        <small>{hasResults ? '可使用 Excel 開啟，方便整理論文資料。' : '完成至少一項練習後即可匯出。'}</small>
      </div>
    </div>

    <div className="results-grid" aria-label="成果摘要">
      <article className="result-summary-card">
        <span>學科</span><h3>8 題學科練習</h3>
        <strong>{bestTheory === null ? '尚未完成' : `最佳 ${bestTheory} / 8 題`}</strong>
        <small>完成 {theory.length} 次</small>
      </article>
      <article className="result-summary-card">
        <span>學科</span><h3>80 題模擬考</h3>
        <strong>{bestExam === null ? '尚未完成' : `最高 ${bestExam} 分｜及格 ${passedExams} 次`}</strong>
        <small>完成 {exams.length} 次</small>
      </article>
      <article className="result-summary-card">
        <span>術科</span><h3>第一題｜液位控制</h3>
        <strong>{practicalSummary(first)}</strong>
        <small>依完成紀錄計算最快時間</small>
      </article>
      <article className="result-summary-card">
        <span>術科</span><h3>第二題｜馬達正反轉</h3>
        <strong>{practicalSummary(second)}</strong>
        <small>依完成紀錄計算最快時間</small>
      </article>
      <article className="result-summary-card">
        <span>術科</span><h3>第三題｜故障警報</h3>
        <strong>{practicalSummary(third)}</strong>
        <small>依完成紀錄計算最快時間</small>
      </article>
      <article className="result-summary-card">
        <span>術科</span><h3>第四題｜自動交替</h3>
        <strong>{practicalSummary(fourth)}</strong>
        <small>依完成紀錄計算最快時間</small>
      </article>
      <article className="result-summary-card">
        <span>術科</span><h3>第五題｜簡易昇降機</h3>
        <strong>{practicalSummary(fifth)}</strong>
        <small>依完成紀錄計算最快時間</small>
      </article>
      <article className="result-summary-card">
        <span>術科</span><h3>第六題｜近接開關交替啟停</h3>
        <strong>{practicalSummary(sixth)}</strong>
        <small>依完成紀錄計算最快時間</small>
      </article>
    </div>

    <LearningAgent storage={storage} endpoint={agentEndpoint} onOpenPractical={onOpenPractical} onOpenTheory={onOpenTheory} onOpenExam={onOpenExam} />

    <section className="results-recommendations" aria-label="下一步練習建議">
      <h3>下一步練習建議</h3>
      <p>根據{cloudAccount ? '目前帳號' : '這台裝置'}保存的錯題與實際嘗試過的接線產生；術科詳細錯誤從更新後的檢查開始記錄。</p>
      {recommendations.length === 0 ? <><p>目前沒有錯誤紀錄。完成一次接線檢查或學科測驗後，這裡會顯示建議。</p>{aiEndpoint && <article className="recommendation-card"><h4>{demoRecommendation.title}</h4><p>{demoRecommendation.reason}</p><button type="button" disabled={loadingExplanation === demoRecommendation.kind} onClick={() => void explainRecommendation(demoRecommendation)}>{loadingExplanation === demoRecommendation.kind ? '正在整理練習建議…' : '查看練習建議（示範資料）'}</button>{explanation[demoRecommendation.kind] && <p role="status">{explanation[demoRecommendation.kind]}</p>}</article>}</> : <div className="recommendation-grid">{recommendations.map((item) => <article className="recommendation-card" key={item.kind}>
        <h4>{item.title}</h4><p>{item.reason}</p>
        <button type="button" onClick={() => openRecommendation(item)}>{item.action}</button>
        {aiEndpoint && <button type="button" disabled={loadingExplanation === item.kind} onClick={() => void explainRecommendation(item)}>{loadingExplanation === item.kind ? '正在整理練習建議…' : '查看練習建議'}</button>}
        {explanation[item.kind] && <p role="status">{explanation[item.kind]}</p>}
      </article>)}</div>}
    </section>

    <div className="results-history">
      <div><p className="eyebrow">術科練習明細</p><h3>最近完成紀錄</h3></div>
      {practical.length === 0 ? <p className="empty-results">尚無完成紀錄</p> : <div className="results-table-wrap"><table className="results-table">
        <thead><tr><th>題目</th><th>完成時間</th><th>作答時間</th><th>檢查</th><th>錯誤</th><th>提示</th></tr></thead>
        <tbody>{practical.slice(0, 10).map((record, index) => <tr key={`${record.questionId}-${record.completedAt}-${index}`}>
          <td>{questionNames[record.questionId]}</td>
          <td><time dateTime={new Date(record.completedAt).toISOString()}>{new Date(record.completedAt).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time></td>
          <td>{durationLabel(0, practiceDurationSeconds(record) * 1000)}</td>
          <td>{record.checkCount} 次</td>
          <td>錯誤 {practicalErrors(record)} 次</td>
          <td>提示 {record.hintCount} 次</td>
        </tr>)}</tbody>
      </table></div>}
    </div>
    {!storage && <p className="storage-warning">瀏覽器儲存目前不可用，暫時無法讀取成果。</p>}
  </section>;
}
