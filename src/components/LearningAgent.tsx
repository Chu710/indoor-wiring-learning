import { useCallback, useEffect, useRef, useState } from 'react';
import type { PracticalQuestionId } from '../practical/types';
import { agentOptions, assessProgress, clearAgentSession, loadAgentSession, progressSnapshot, saveAgentSession, type AgentOutcome, type AgentSession } from '../results/agent';
import { appendAgentHistory, loadAgentHistory } from '../results/agentHistory';
import { createAgentHistoryCsv, downloadAgentHistoryCsv } from '../results/export';
import type { LearningRecommendation } from '../results/recommend';

interface Props {
  storage: Storage | null;
  endpoint: string;
  onOpenPractical?: (id: PracticalQuestionId) => void;
  onOpenTheory?: () => void;
  onOpenExam?: () => void;
}

export function LearningAgent({ storage, endpoint, onOpenPractical, onOpenTheory, onOpenExam }: Props) {
  const [session, setSession] = useState<AgentSession | null>(() => storage ? loadAgentSession(storage) : null);
  const [history, setHistory] = useState(() => storage ? loadAgentHistory(storage) : []);
  const sessionRef = useRef(session);
  const [busy, setBusy] = useState(false);
  const advancing = useRef(false);

  const save = useCallback((next: AgentSession | null) => {
    const previous = sessionRef.current;
    sessionRef.current = next;
    setSession(next);
    if (!storage) return;
    if (next) saveAgentSession(storage, next);
    else clearAgentSession(storage);
    if (!next && !previous) return;
    if (!next && previous?.phase === 'complete') return;
    const event = next ? {
      action: next.phase === 'complete' ? 'ended' as const : next.phase === 'practicing' ? 'started' as const : 'planned' as const,
      round: next.round, title: next.target?.title ?? '本輪練習完成', source: next.source, outcome: next.lastOutcome,
    } : {
      action: 'ended' as const, round: previous!.round, title: previous!.target?.title ?? '助教流程',
      source: previous!.source, outcome: previous!.lastOutcome,
    };
    setHistory(appendAgentHistory(storage, event));
  }, [storage]);

  const planNext = useCallback(async (round: number, lastOutcome: AgentOutcome | null, completedKind?: LearningRecommendation['kind']) => {
    if (!storage) return;
    const options = agentOptions(storage, completedKind);
    if (options.length === 0) {
      save({ phase: 'complete', round, target: null, baseline: null, guidance: '本輪已完成。你可以繼續練習其他題目；有新錯誤紀錄時再重新啟動助教。', source: 'rules', lastOutcome });
      return;
    }
    setBusy(true);
    let selected = options[0];
    let guidance = selected.reason;
    let source: AgentSession['source'] = 'rules';
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ options: options.map(({ kind, title, reason, evidence }) => ({ kind, title, reason, evidence })) }),
      });
      if (!response.ok) throw new Error('planning unavailable');
      const data: { choiceIndex?: number; guidance?: string } = await response.json();
      if (!Number.isInteger(data.choiceIndex) || data.choiceIndex! < 0 || data.choiceIndex! >= options.length || typeof data.guidance !== 'string' || !data.guidance.trim()) throw new Error('invalid plan');
      selected = options[data.choiceIndex!];
      guidance = data.guidance.trim();
      source = 'gemini';
    } catch { /* Keep the validated local recommendation if Gemini is unavailable. */ }
    save({ phase: 'planned', round, target: selected, baseline: null, guidance, source, lastOutcome });
    setBusy(false);
  }, [endpoint, save, storage]);

  useEffect(() => {
    if (!storage || session?.phase !== 'practicing' || !session.target || !session.baseline || advancing.current) return;
    const outcome = assessProgress(storage, session.target, session.baseline);
    if (outcome === 'unchanged') return;
    advancing.current = true;
    void planNext(session.round + 1, outcome, outcome === 'completed' ? session.target.kind : undefined)
      .finally(() => { advancing.current = false; });
  }, [planNext, session, storage]);

  const openTarget = () => {
    if (!storage || !session?.target) return;
    const next: AgentSession = { ...session, phase: 'practicing', baseline: progressSnapshot(storage, session.target) };
    save(next);
    const target = session.target;
    if (target.kind === 'practical' && target.questionId) onOpenPractical?.(target.questionId);
    if (target.kind === 'theory') onOpenTheory?.();
    if (target.kind === 'exam') onOpenExam?.();
  };

  return <section className="learning-agent" aria-label="AI 學習助教">
    <div className="learning-agent-heading"><div><p className="eyebrow">依練習紀錄安排下一步</p><h3>AI 學習助教</h3></div>{session && <span>第 {session.round} 輪</span>}</div>
    <p>助教會讀取練習紀錄來安排下一步；完成後回到「學習成果」，它會重新分析。登入後，紀錄與助教進度會同步至同一帳號的其他裝置；未登入時則保存在這台裝置。接線正誤仍由網站規則判定。</p>
    {!storage && <p role="status">這個瀏覽器無法儲存練習紀錄，暫時不能啟動助教。</p>}
    {!session && storage && <button type="button" className="primary" disabled={busy} onClick={() => void planNext(1, null)}>{busy ? '正在安排練習…' : '開始 AI 學習助教'}</button>}
    {session?.phase === 'planned' && session.target && <div className="learning-agent-task">
      {session.lastOutcome === 'completed' && <p role="status">上一項練習已完成，助教已安排下一步。</p>}
      {session.lastOutcome === 'needs-work' && <p role="status">已看到新的練習紀錄，還有需要複習的地方。</p>}
      <h4>{session.target.title}</h4><p>{session.guidance}</p>
      <small>{session.source === 'gemini' ? 'Gemini 依網站候選練習規劃' : '目前依網站紀錄安排；Gemini 暫時無法使用'}</small>
      <div className="learning-agent-actions"><button type="button" className="primary" onClick={openTarget}>開始這項練習</button><button type="button" disabled={busy} onClick={() => void planNext(session.round, session.lastOutcome)}>重新安排</button></div>
    </div>}
    {session?.phase === 'practicing' && session.target && <div className="learning-agent-task">
      <h4>目前任務：{session.target.title}</h4><p>{busy ? '正在分析新的練習紀錄…' : '完成一次接線檢查或學科測驗後，回到這頁就會自動安排下一步。'}</p>
      <button type="button" disabled={busy} onClick={openTarget}>返回這項練習</button>
    </div>}
    {session?.phase === 'complete' && <div className="learning-agent-task"><p role="status">{session.guidance}</p><button type="button" onClick={() => save(null)}>開始新一輪</button></div>}
    {session && <button type="button" className="learning-agent-stop" onClick={() => save(null)}>結束助教流程</button>}
    <div className="learning-agent-history">
      <div className="learning-agent-history-heading"><h4>助教練習歷程</h4><button type="button" disabled={history.length === 0} onClick={() => downloadAgentHistoryCsv(createAgentHistoryCsv(history))}>匯出助教歷程 CSV</button></div>
      {history.length === 0 ? <p>開始助教後，這裡會記下每輪安排與練習進度。</p> : <ol>{history.slice(-8).reverse().map((event) => <li key={event.id}>
        <time dateTime={new Date(event.completedAt).toISOString()}>{new Date(event.completedAt).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
        {' · 第 '}{event.round}{' 輪 · '}{event.action === 'planned' ? '安排' : event.action === 'started' ? '開始' : '結束'}{'：'}{event.title}
        {event.action === 'planned' && <small>（{event.source === 'gemini' ? 'Gemini' : '網站規則'}{event.outcome === 'completed' ? '，上一項已完成' : event.outcome === 'needs-work' ? '，上一項需複習' : ''}）</small>}
      </li>)}</ol>}
    </div>
  </section>;
}
