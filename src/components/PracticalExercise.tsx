import { TransferTaskPanel } from './TransferTaskPanel';
import { requiredTransferChecks } from '../practical/q7/simulate';
import { PracticalQuestionNav } from './PracticalQuestionNav';
import { useWireHistory } from './useWireHistory';
import { WiringModes } from './WiringModes';
import { useEffect, useMemo, useState } from 'react';
import { getBrowserStorage } from '../b11/session';
import { publicAssetPath } from '../config/publicAssetPath';
import { motorChecks } from '../b11/simulate';
import { getPracticalQuestion } from '../practical/questions';
import {
  appendQuestionRecord, clearQuestionDraft, draftKey, loadQuestionDraft,
  loadQuestionRecords, saveQuestionDraft, type PracticeErrorEvent,
} from '../practical/session';
import { initialPracticalSimulation, nextPracticalSimulation, type PracticalSimulationAction } from '../practical/simulation';
import { liquidChecks } from '../practical/q1/simulate';
import { requiredElevatorChecks } from '../practical/q5/simulate';
import { requiredProximityChecks } from '../practical/q6/simulate';
import type { Diagnostic, PracticalQuestion, PracticalQuestionId, Wire, WireColor } from '../practical/types';
import { validatePracticalWiring } from '../practical/validate';
import { LiquidLevelTaskPanel } from './LiquidLevelTaskPanel';
import { FaultAlarmTaskPanel } from './FaultAlarmTaskPanel';
import { AlternatingTaskPanel } from './AlternatingTaskPanel';
import { ElevatorTaskPanel } from './ElevatorTaskPanel';
import { ProximityTaskPanel } from './ProximityTaskPanel';
import { PartsPanel } from './PartsPanel';
import { TaskPanel } from './TaskPanel';
import { Workspace } from './Workspace';
import { sequence } from '../practical/wiringGuide';
import { cabinetPosition, separateDevices } from '../practical/cabinetLayout';

const emptyErrors = { danger: 0, structure: 0, function: 0 };

const oldQ2Layout: Record<string, [number, number]> = {
  supply: [80, 80], nfb: [225, 80], 'pf-a': [385, 80], 'pf-b': [550, 80],
  stop: [1025, 80], forward: [1205, 80], reverse: [1025, 260],
  mcf: [225, 390], mcr: [385, 390], thry: [575, 410],
  'lamp-f': [1205, 260], 'lamp-r': [1025, 410], 'lamp-g': [1205, 410], buzzer: [1025, 530],
  tb5: [790, 68], tb1: [225, 680], motor: [790, 900], earth: [575, 700],
};

const oldAlarmLayout: Record<string, number[]> = {"supply":[80,80],"nfb":[230,80],"fuse-a":[390,80],"fuse-b":[560,80],"tb5":[790,80],"mc":[80,390],"thry":[230,390],"relay-x1":[390,390],"relay-x2":[560,390],"tb1":[790,390],"earth":[80,680],"motor":[230,680],"pb1":[1025,80],"pb2":[1025,260],"pb3":[1025,540],"lamp-g":[1205,80],"lamp-r":[1205,260],"lamp-y":[1205,390],"buzzer":[1205,540]};

export function positionedQuestion(base: PracticalQuestion, positions?: Record<string, { x: number; y: number }>): PracticalQuestion {
  return { ...base, parts: base.parts.map((original) => {
    const part = cabinetPosition(base.number, original);
    const saved = positions?.[part.id];
    if (!saved || (saved.x === original.x && saved.y === original.y)) return part;
    // 只搬移舊版預設座標，保留使用者自行拖曳的器材與既有接線。
    const previous = oldAlarmLayout[part.id];
    if (base.number === 3 && previous && saved?.x === previous[0] && saved.y === previous[1]) return part;
    const old = oldQ2Layout[part.id];
    if (base.id === 'b11-q2-internal-wireway-v5' && saved && ((old && saved.x === old[0] && saved.y === old[1]) || (part.id === 'motor' && saved.x === 1205 && saved.y === 680))) return part;
    return { ...part, ...(saved ?? {}) };
  }) };
}

export function PracticalExercise({ questionId, onQuestionChange }: { questionId: PracticalQuestionId; onQuestionChange?: (id: PracticalQuestionId) => void }) {
  const baseQuestion = getPracticalQuestion(questionId);
  if (!baseQuestion) throw new Error(`Unknown practical question: ${questionId}`);
  const [storage] = useState(() => getBrowserStorage(() => window.localStorage));
  const [initial] = useState(() => {
    try {
      const hasCurrentDraft = storage?.getItem(draftKey(questionId)) !== null;
      const draft = storage ? loadQuestionDraft(storage, questionId) : null;
      return { draft, corrupt: Boolean(hasCurrentDraft && !draft) };
    } catch {
      return { draft: null, corrupt: true };
    }
  });
  const restored = initial.draft;
  const [question, setQuestion] = useState(() => positionedQuestion(baseQuestion, restored?.positions));
  const visibleQuestion = useMemo(() => separateDevices(question, positionedQuestion(baseQuestion)), [question, baseQuestion]);
  const { wires, setWires, resetWires, controls } = useWireHistory(() => restored?.wires ?? [], () => {
    setSegmentComplete(false);
    setAnswerVisible(false);
    resetCheck();
  });
  const [color, setColor] = useState<WireColor>('red');
  const [checked, setChecked] = useState(false);
  const [segmentChecked, setSegmentChecked] = useState(false);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [hintLevel, setHintLevel] = useState(0);
  const [answerVisible, setAnswerVisible] = useState(false);
  const [simulation, setSimulation] = useState(() => initialPracticalSimulation(baseQuestion));
  const [startedAt, setStartedAt] = useState(restored?.startedAt ?? Date.now());
  const [elapsed, setElapsed] = useState(restored?.elapsedSeconds ?? 0);
  const [checkCount, setCheckCount] = useState(restored?.checkCount ?? 0);
  const [errorCounts, setErrorCounts] = useState(restored?.errorCounts ?? emptyErrors);
  const [errorEvents, setErrorEvents] = useState<PracticeErrorEvent[]>(restored?.errorEvents ?? []);
  const [hintCount, setHintCount] = useState(restored?.hintCount ?? 0);
  const [storageWarning, setStorageWarning] = useState(initial.corrupt);
  const [completed, setCompleted] = useState(false);
  const [historyCount, setHistoryCount] = useState(() => storage ? loadQuestionRecords(storage, questionId).length : 0);
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [segmentComplete, setSegmentComplete] = useState(false);
  const segment = question.segments[segmentIndex];

  useEffect(() => {
    if (completed) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setElapsed((seconds) => seconds + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [completed]);

  useEffect(() => {
    if (completed) return;
    const positions = Object.fromEntries(question.parts.map((part) => [part.id, { x: part.x, y: part.y }]));
    if (!storage || !saveQuestionDraft(storage, { questionId, startedAt, elapsedSeconds: elapsed, wires, positions, checkCount, errorCounts, errorEvents, hintCount })) setStorageWarning(true);
  }, [question, startedAt, elapsed, wires, checkCount, errorCounts, errorEvents, hintCount, completed, questionId, storage]);

  useEffect(() => {
    if (completed || !checked || diagnostics.length) return;
    const required = simulation.kind === 'liquid-level'
      ? liquidChecks.map(([action]) => action)
      : simulation.kind === 'fault-alarm'
        ? ['start', 'stop', 'trip', 'silence', 'reset']
        : simulation.kind === 'alternating-motors'
          ? ['start', 'alternate-to-M2', 'alternate-to-M1', 'stop', 'trip1', 'trip2', 'reset1', 'reset2', 'panel-power', 'switch-a', 'switch-b', 'check-socket']
        : simulation.kind === 'elevator'
          ? requiredElevatorChecks
        : simulation.kind === 'power-transfer'
          ? requiredTransferChecks
        : simulation.kind === 'proximity-alternating'
          ? requiredProximityChecks
        : motorChecks.map(([action]) => action);
    if (!required.every((action) => simulation.state.tested.includes(action as never))) return;
    const positions = Object.fromEntries(question.parts.map((part) => [part.id, { x: part.x, y: part.y }]));
    const record = { questionId, startedAt, elapsedSeconds: elapsed, wires, positions, checkCount, errorCounts, errorEvents, hintCount, completedAt: Date.now(), completed: true, simulationResults: simulation.state.tested };
    if (!storage || !appendQuestionRecord(storage, record)) { setStorageWarning(true); return; }
    clearQuestionDraft(storage, questionId);
    setHistoryCount((count) => count + 1);
    setCompleted(true);
  }, [checked, completed, diagnostics, simulation, question, questionId, startedAt, elapsed, wires, checkCount, errorCounts, errorEvents, hintCount, storage]);

  const resetCheck = () => {
    setChecked(false); setSegmentChecked(false); setDiagnostics([]); setHintLevel(0);
    setSimulation(initialPracticalSimulation(question));
  };
  const addWire = (from: string, to: string, wireColor: WireColor) => {
    if (from === to || wires.some((wire) => [wire.from, wire.to].includes(from) && [wire.from, wire.to].includes(to))) return;
    const known = new Set(question.parts.flatMap((part) => part.terminals.map((pin) => pin.id)));
    if (!known.has(from) || !known.has(to)) return;
    setWires([...wires, { id: crypto.randomUUID(), from, to, color: wireColor, createdAt: Date.now() }]);
  };
  const recordIssues = (issues: Diagnostic[], selectedSegmentId: string | null) => {
    const checkedAt = Date.now();
    const attemptedIssues = issues.filter((issue) => wires.some((wire) => issue.terminals.includes(wire.from) || issue.terminals.includes(wire.to)));
    setCheckCount((count) => count + 1);
    setErrorCounts((counts) => ({
      danger: counts.danger + issues.filter((item) => item.kind === 'danger').length,
      structure: counts.structure + issues.filter((item) => item.kind === 'structure').length,
      function: counts.function + issues.filter((item) => item.kind === 'function').length,
    }));
    setErrorEvents((events) => [...events, ...attemptedIssues.map((issue) => ({
      checkedAt,
      segmentId: selectedSegmentId ?? question.segments.find((candidate) => candidate.netIndexes.some((index) => question.referenceNets[index]?.some((terminal) => issue.terminals.includes(terminal))))?.id ?? null,
      kind: issue.kind, area: issue.area, message: issue.message, terminals: issue.terminals,
    }))].slice(-300));
  };
  const check = () => {
    const issues = validatePracticalWiring(question, wires);
    if (!issues.length && simulation.kind === 'reverse-motor') {
      setSimulation(nextPracticalSimulation(simulation, 'release', question, wires));
    }
    setDiagnostics(issues); setChecked(true); setSegmentChecked(false); setHintLevel(0);
    recordIssues(issues, null);
  };
  const checkSegment = () => {
    const issues = validatePracticalWiring(question, wires, segment.netIndexes.map((index) => question.referenceNets[index]));
    setDiagnostics(issues); setChecked(false); setSegmentChecked(true); setHintLevel(0); setSegmentComplete(issues.length === 0);
    recordIssues(issues, segment.id);
  };
  const reset = () => {
    if (!window.confirm('確定要重新開始這次練習嗎？')) return;
    if (storage) clearQuestionDraft(storage, questionId);
    setQuestion(positionedQuestion(baseQuestion)); resetWires(); setColor('red'); setStartedAt(Date.now()); setElapsed(0);
    setAnswerVisible(false); setCheckCount(0); setErrorCounts(emptyErrors); setErrorEvents([]); setHintCount(0); setCompleted(false); setSegmentIndex(0); setSegmentComplete(false); resetCheck();
  };
  const loadReference = () => {
    const referenceWires = sequence(question).map(wire => ({ ...wire, id: 'reference-' + wire.to, createdAt: Date.now() }));
    setWires(referenceWires); setAnswerVisible(true);
  };
  const runAction = (action: PracticalSimulationAction) => setSimulation((state) => nextPracticalSimulation(state, action, question, wires));

  const panelProps = {
    diagnostics, checked, segmentChecked, hintLevel, color, answerVisible, segment,
    segmentNumber: segmentIndex + 1, segmentCount: question.segments.length, segmentComplete,
    onColor: setColor, onCheck: check, onCheckSegment: checkSegment,
    onNextSegment: () => { setSegmentIndex((index) => Math.min(question.segments.length - 1, index + 1)); setSegmentComplete(false); setSegmentChecked(false); setDiagnostics([]); setHintLevel(0); },
    onHint: () => { setHintLevel((level) => Math.min(3, level + 1)); setHintCount((count) => count + 1); },
    onShowAnswer: () => { setAnswerVisible(true); setHintCount((count) => count + 1); },
    onReset: reset,
    onClear: () => setWires([]),
    onLoadReference: loadReference,
  };

  const removeWire = (id: string) => {
    setWires(wires.filter(wire => wire.id !== id));
  };
  const board = <>
    <div className="practical-workbench">
    <PartsPanel question={question} />
    <Workspace history={controls()} issues={diagnostics} showTestLink={checked && !diagnostics.length}
      checkFeedback={checked ? diagnostics.length ? '尚未完成，請依提示繼續接線。' : '接線檢查通過，可以開始模擬測試。' : segmentChecked ? '本段檢查通過。' : undefined} question={visibleQuestion} wires={wires} color={color} answerVisible={answerVisible} onColor={setColor} onCheck={check} onAddWire={addWire} onRemoveWire={removeWire} onMovePart={(id, x, y) => setQuestion((existing) => ({ ...existing, parts: existing.parts.map((part) => part.id === id ? { ...part, x, y } : part) }))} onApplyLayout={() => setQuestion(positionedQuestion(baseQuestion))} />
    {simulation.kind === 'liquid-level'
      ? <LiquidLevelTaskPanel {...panelProps} state={simulation.state} onAction={(action) => runAction(action)} />
      : simulation.kind === 'fault-alarm'
        ? <FaultAlarmTaskPanel {...panelProps} state={simulation.state} onAction={(action) => runAction(action)} />
        : simulation.kind === 'alternating-motors'
          ? <AlternatingTaskPanel {...panelProps} state={simulation.state} onAction={(action) => runAction(action)} />
        : simulation.kind === 'elevator'
          ? <ElevatorTaskPanel {...panelProps} state={simulation.state} onAction={(action) => runAction(action)} />
        : simulation.kind === 'power-transfer'
          ? <TransferTaskPanel {...panelProps} state={simulation.state} onAction={runAction} />
        : simulation.kind === 'proximity-alternating'
          ? <ProximityTaskPanel {...panelProps} state={simulation.state} onAction={(action) => runAction(action)} />
        : <TaskPanel {...panelProps} motor={simulation.state} onMotorAction={(action) => runAction(action)} />}
    </div>
    <div className="practice-footer" role="status">檢查 {checkCount} 次 · 錯誤 {errorCounts.danger + errorCounts.structure + errorCounts.function} 次 · 提示 {hintCount} 次 · 已完成 {historyCount} 次{storageWarning && <strong>　草稿內容損壞或題號不符，已從空白練習開始；本機儲存也可能無法保留。</strong>}</div>
  </>;
  const numeral = '一二三四五六七'[question.number - 1];
  return <>
    {onQuestionChange && <PracticalQuestionNav value={questionId} onChange={onQuestionChange}
      activeProgress={{ wires: completed ? 0 : wires.length, records: historyCount }} />}
    <div className="practical-summary" aria-label="術科練習資訊">
      <strong>{question.title}</strong><span>{question.number >= 4 ? (completed ? '教學練習完成' : '教學練習中') : (completed ? '圖面練習完成' : '圖面練習中')}</span><time>{Math.floor(elapsed / 60).toString().padStart(2, '0')}:{(elapsed % 60).toString().padStart(2, '0')}</time>
    </div>
    <details className="official-schematic">
      <summary>查看官方 B11 第{numeral}題電路圖</summary>
      <p>來源：{question.schematic.sourceLabel}。端子號為圖面教學標示，實體配線仍須核對器材與指導教師。</p>
      <img src={question.schematic.src} alt={question.schematic.alt} />
      {question.number >= 4 && <>
        <p>第{numeral}題附圖（一）：屋內線路與電機控制裝置工作圖，印刷頁 {[41,52,63,74][question.number - 4]}。</p>
        <img src={publicAssetPath(import.meta.env.BASE_URL, 'b11-q' + question.number + '-official-layout.png')} alt={`第${numeral}題官方屋內線路與電機控制裝置工作圖`} />
      </>}
      {question.number === 7 && <>
        <p>第七題單線圖，印刷頁 73。對照兩路電源、切換裝置及屋內分路。</p>
        <img loading="lazy" src={publicAssetPath(import.meta.env.BASE_URL, 'b11-q7-official-single.png')} alt="第七題官方單線圖" />
        <p>第七題附圖（三）器具位置圖，印刷頁 76。練習畫面依操作空間簡化配置，分電盤內部以成對端子表示。</p>
        <img loading="lazy" src={publicAssetPath(import.meta.env.BASE_URL, 'b11-q7-official-positions.png')} alt="第七題官方器具位置圖" />
      </>}
    </details>
    <WiringModes controls={controls} question={visibleQuestion} wires={wires} onAddWire={addWire} onRemoveWire={removeWire} onGuide={() => setHintCount(count => count + 1)}>{board}</WiringModes>
  </>;
}
