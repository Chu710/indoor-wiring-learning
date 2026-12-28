import { useEffect, useState } from 'react';
import type { AccountView } from './account/AccountShell';
import { getBrowserStorage } from './b11/session';
import { ExamMock } from './components/ExamMock';
import { PracticalExercise } from './components/PracticalExercise';
import { ResultsDashboard } from './components/ResultsDashboard';
import { TheoryQuiz } from './components/TheoryQuiz';
import { getPracticalQuestion, practicalQuestions } from './practical/questions';
import type { PracticalQuestionId } from './practical/types';
import { priorityRecommendation } from './results/recommend';
import './styles.css';

type View = 'practical' | 'theory' | 'exam' | 'results';

export default function App({ account }: { account?: AccountView }) {
  const [view, setView] = useState<View>(() => window.location.hash === '#theory' ? 'theory' : window.location.hash === '#exam' ? 'exam' : window.location.hash === '#results' ? 'results' : 'practical');
  const [questionId, setQuestionId] = useState<PracticalQuestionId>(() =>
    practicalQuestions.find(q => window.location.hash === '#practical/' + q.number)?.id ?? 'b11-q2-internal-wireway-v5');
  const question = getPracticalQuestion(questionId)!;
  useEffect(() => {
    if (view !== 'practical') return;
    const hash = question.number === 2 ? '#practical' : '#practical/' + question.number;
    if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
  }, [view, question.number]);
  const open = (next: View) => { window.history.replaceState(null, '', `#${next}`); setView(next); };
  const storage = getBrowserStorage(() => window.localStorage);
  const suggestion = storage ? priorityRecommendation(storage) : null;
  const openSuggestion = () => {
    if (!suggestion) return;
    if (suggestion.kind === 'practical' && suggestion.questionId) setQuestionId(suggestion.questionId);
    open(suggestion.kind);
  };

  return <main className="app-shell">
    <header><div><p>室內配線丙級｜學術科互動練習</p><h1>{view === 'theory' ? '學科練習｜電動機裝置' : view === 'exam' ? '學科模擬考｜80 題' : view === 'results' ? '學習成果｜練習紀錄' : question.title}</h1><small>{view === 'theory' ? '先用 8 題核對電動機概念，再回到 B11 術科配線。' : view === 'exam' ? '依官方公開題庫選題，限時 100 分鐘作答。' : view === 'results' ? '查看學科成績、術科完成時間、錯誤與提示次數。' : '依官方附圖建立主電路、控制迴路與接地；端子號為圖面教學標示，實體配線仍須核對器材與指導教師。'}</small></div><div className="header-meta"><nav className="mode-nav" aria-label="練習類型"><button aria-pressed={view === 'practical'} onClick={() => open('practical')}>術科配線</button><button aria-pressed={view === 'theory'} onClick={() => open('theory')}>學科練習</button><button aria-pressed={view === 'exam'} onClick={() => open('exam')}>80 題模擬考</button><button aria-pressed={view === 'results'} onClick={() => open('results')}>學習成果</button></nav><span>{account?.user ? `已登入：${account.user.displayName || account.user.email || 'Google 帳號'}｜${account.status === 'saving' ? '同步中' : account.status === 'error' ? '同步失敗' : '已同步'}` : view === 'theory' ? '8 題入門練習' : view === 'exam' ? '80 題限時測驗' : view === 'results' ? '本機學習紀錄' : 'B11 術科圖面練習'}</span>{account?.configured && <div className="account-controls">{account.user ? <><button type="button" onClick={() => void account.refresh()}>讀取最新紀錄</button>{account.canImport && <button type="button" onClick={() => void account.importGuest()}>匯入原有本機紀錄</button>}{account.status === 'error' && <button type="button" onClick={() => void account.retry()}>重試同步</button>}<button type="button" onClick={() => void account.signOut()}>登出</button></> : <button type="button" onClick={() => void account.signIn()}>使用 Google 帳號登入</button>}{account.message && <small role="status">{account.message}</small>}</div>}</div></header>
    {suggestion && view !== 'results' && <aside className="priority-recommendation" aria-label="優先練習建議"><div><strong>建議先練：{suggestion.title}</strong><p>{suggestion.reason}</p></div><button type="button" onClick={openSuggestion}>{suggestion.action}</button></aside>}
    {view === 'theory' ? <TheoryQuiz /> : view === 'exam' ? <ExamMock /> : view === 'results' ? <ResultsDashboard cloudAccount={Boolean(account?.user)} onOpenPractical={(id) => { setQuestionId(id); open('practical'); }} onOpenTheory={() => open('theory')} onOpenExam={() => open('exam')} /> : <>
      <PracticalExercise key={questionId} questionId={questionId} onQuestionChange={setQuestionId} />
    </>}
  </main>;
}
