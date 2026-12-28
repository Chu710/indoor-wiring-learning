import { getBrowserStorage } from '../b11/session';
import { useEffect, useState, type ReactNode } from 'react';
import { b11Question4 } from '../practical/q4/question';
import type { PracticalQuestion, WiringQuestion, Wire, WireColor } from '../practical/types';
import { validatePracticalWiring } from '../practical/validate';
import { Workspace } from './Workspace';
import { useWireHistory, type WireControls } from './useWireHistory';
import type { Diagnostic } from '../practical/types';
import { GuideContext } from './GuideContext';
import { lightingPositions } from '../practical/cabinetLayout';
import { sequence } from '../practical/wiringGuide';
export { sequence } from '../practical/wiringGuide';

const scopes = ['控制箱', '電燈分路', '全部配線'] as const;
type Scope = typeof scopes[number];
const lightingDevices = ['light-breaker', 'switch-a', 'switch-b', 'light'];

export function splitWiring(question: PracticalQuestion) {
  const embedded = question.parts.some(part => part.id === 'light-breaker');
  const source = embedded ? question : b11Question4;
  const lightingNets = source.referenceNets.filter(net =>
    net.some(pin => lightingDevices.includes(pin.split('.')[0])))
    .map(net => net.filter(pin => !['socket', 'socket-breaker'].includes(pin.split('.')[0])));
  const pins = new Set(lightingNets.flat());
  const parts = source.parts.filter(part => part.terminals.some(pin => pins.has(pin.id)));
  const lighting: WiringQuestion = {
    id: 'light-study', title: '電燈分路', source: source.source,
    parts: lightingPositions(parts).map(part => ({
      ...part,
      terminals: part.terminals.filter(pin => pins.has(pin.id)),
    })),
    referenceNets: lightingNets,
    fixedConnections: source.fixedConnections.filter(pair => pair.every(pin => pins.has(pin))),
    dangerPairs: source.dangerPairs.filter(pair => pair.every(pin => pins.has(pin))),
  };
  if (!embedded) return { embedded, lighting, control: question };

  const controlParts = question.parts.filter(part => !lightingDevices.includes(part.id))
    .map(part => ({ ...part, terminals: part.terminals.filter(pin => !pins.has(pin.id) || part.id === 'panel-main') }));
  const controlPins = new Set(controlParts.flatMap(part => part.terminals.map(pin => pin.id)));
  return { embedded, lighting, control: {
    ...question, parts: controlParts,
    referenceNets: question.referenceNets.map(net => net.filter(pin => controlPins.has(pin))).filter(net => net.length > 1),
    fixedConnections: question.fixedConnections.filter(pair => pair.every(pin => controlPins.has(pin))),
    dangerPairs: question.dangerPairs.filter(pair => pair.every(pin => controlPins.has(pin))),
  } };
}

function belongs(wire: Wire, question: WiringQuestion) {
  return [wire.from, wire.to].every(id => question.parts.some(part => part.terminals.some(pin => pin.id === id)));
}

export function restoreLighting(raw: string | null, lighting: WiringQuestion): Wire[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    const pins = new Set(lighting.parts.flatMap(p => p.terminals.map(t => t.id)));
    if (!Array.isArray(value)) return [];
    const valid: Wire[] = [];
    for (const wire of value) {
      if (!wire || typeof wire.id !== 'string' || typeof wire.createdAt !== 'number'
        || !pins.has(wire.from) || !pins.has(wire.to) || wire.from === wire.to
        || !['red','black','white','green'].includes(wire.color)) continue;
      if (!valid.some(w => w.id === wire.id || (w.from === wire.from && w.to === wire.to) || (w.from === wire.to && w.to === wire.from))) valid.push(wire);
    }
    return valid;
  } catch { return []; }
}

interface Props {
  question: PracticalQuestion;
  children: ReactNode;
  wires: Wire[];
  onAddWire: (from: string, to: string, color: WireColor) => void;
  onRemoveWire: (id: string) => void;
  onGuide?: () => void;
  controls?: (visible: (wire: Wire) => boolean) => WireControls;
}

export function WiringModes({question, children, wires, onAddWire, onRemoveWire, onGuide, controls: wireControls}: Props) {
  const { embedded, lighting, control } = splitWiring(question);
  const draftKey = question.number === 3 ? 'alarm-lighting-practice-v1' : `lighting-practice-v1:${question.id}`;
  const [storage] = useState(() => getBrowserStorage(() => window.localStorage));
  const [saveFailed, setSaveFailed] = useState(false);
  const [speed, setSpeed] = useState(1250);
  const [scope, setScope] = useState<Scope>(embedded ? '全部配線' : '控制箱');
  const [demo, setDemo] = useState(false);
  const [guided, setGuided] = useState(false);
  const [step, setStep] = useState(1);
  const [paused, setPaused] = useState(false);
  const [color, setColor] = useState<WireColor>('red');
  const [issues, setIssues] = useState<Diagnostic[]>();
  const { wires: practice, setWires: update, controls: lightingControls } = useWireHistory(() => {
    try { return embedded ? [] : restoreLighting(storage?.getItem(draftKey) ?? null, lighting); } catch { return []; }
  }, () => setIssues(undefined));
  useEffect(() => {
    if (embedded) return;
    try {
      if (!storage) { setSaveFailed(true); return; }
      storage.setItem(draftKey, JSON.stringify(practice));
      setSaveFailed(false);
    } catch { setSaveFailed(true); }
  }, [practice, storage, embedded, draftKey]);
  const fullBoard = embedded && scope === '全部配線';
  const controls = scope === '電燈分路' ? [] : sequence(fullBoard ? question : control);
  const lights = scope === '控制箱' || fullBoard ? [] : sequence(lighting);
  const total = controls.length + lights.length;
  const showingLight = step > controls.length;
  const current = showingLight ? lights[step-controls.length-1] : controls[step-1];
  const currentQuestion = showingLight ? lighting : fullBoard ? question : control;
  const describe = (id: string) => {
    const part = currentQuestion.parts.find(p => p.terminals.some(t => t.id === id));
    return part ? part.name + ' · ' + id.split('.')[1] : id;
  };
  useEffect(() => {
    if (!demo || paused || step >= total) return;
    const timer = window.setTimeout(() => setStep(s => s + 1), speed);
    return () => window.clearTimeout(timer);
  }, [demo, paused, step, total, scope, speed]);
  const [practiceScope, setPracticeScope] = useState(scope);
  const beginGuide = () => {
    const area = demo && !embedded && scope === '全部配線' ? (showingLight ? '電燈分路' : '控制箱') : scope;
    setScope(area); setPracticeScope(area); setDemo(false); setGuided(true); setIssues(undefined);
    if (embedded || area !== '電燈分路') onGuide?.();
  };
  const target = !embedded || scope === '電燈分路' ? lighting : control;
  const scopedWires = embedded ? wires.filter(wire => belongs(wire, target)) : practice;
  const check = () => setIssues(validatePracticalWiring(target, scopedWires));
  const history = embedded ? wireControls?.(wire => belongs(wire, target)) : lightingControls();
  const remove = (id: string) => embedded ? (onRemoveWire(id), setIssues(undefined)) : update(practice.filter(wire => wire.id !== id));
  return <GuideContext.Provider value={guided && !demo}>
    <div className="mode-bar">
      {['練習','示範'].map((label,i) => <select key={label} aria-label={label} className={demo === Boolean(i) ? 'current' : ''} value="" onChange={e => {
        const selected = e.target.value as Scope;
        if (!i) { setPracticeScope(selected); setGuided(false); }
        setScope(selected); setDemo(Boolean(i)); setPaused(false); setStep(1); setIssues(undefined);
      }}><option disabled value="">{label}</option>{scopes.map(s => <option key={s}>{s}</option>)}</select>)}
      <strong>{scope} · {demo ? '示範' : '練習'}</strong>
      {!demo && (guided
        ? <button onClick={() => setGuided(false)}>結束引導</button>
        : <><span className="mode-tip">第一次練習？可先看示範，或跟著提示接線。</span>
          <button onClick={() => { setDemo(true); setPaused(true); setStep(1); setIssues(undefined); }}>看第一條示範</button>
          <button className="primary" onClick={beginGuide}>跟著接線</button></>)}
      {demo && <>
        <span>{showingLight ? '電燈分路' : fullBoard ? '全部配線' : '控制箱'}　{step} / {total}</span>
        <button disabled={step === 1} onClick={() => {setPaused(true); setStep(step-1);}}>上一步</button>
        <button onClick={() => {if(step === total) setStep(1); setPaused(step === total ? false : !paused);}}>{step === total ? '重播' : paused ? '繼續' : '暫停'}</button>
        <button disabled={step === total} onClick={() => {setPaused(true); setStep(step+1);}}>下一步</button>
        <button onClick={() => {setScope(practiceScope); setDemo(false);}}>回到練習</button>
        <button className="primary" onClick={beginGuide}>換我跟著接</button>
      </>}
    </div>
    {!embedded && scope !== '控制箱' && <p>電燈分路是延伸練習，採用第四題的雙三路開關迴路並獨立檢查。</p>}
    {demo && <div className="demo-guide" aria-label="接線示範進度">
      <div><strong>{step === total ? '本次示範已完成' : paused ? '示範已暫停' : '逐條接線示範'}</strong>
        <label>播放速度 <select aria-label="播放速度" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
          <option value={2500}>慢速</option><option value={1250}>一般</option><option value={600}>快速</option>
        </select></label></div>
      <progress max={total} value={step} aria-label="示範完成進度" />
      {current && <p aria-live="polite">{describe(current.from)} → {describe(current.to)}</p>}
      <label>選擇步驟 <input aria-label="示範步驟" type="range" min="1" max={total} value={step} onChange={e => {setPaused(true); setStep(Number(e.target.value));}} /></label>
    </div>}
    {demo ? <div className="practical-workbench">
      <Workspace key={showingLight ? 'light' : 'control'} demo question={currentQuestion}
        wires={showingLight ? lights.slice(0,step-controls.length) : controls.slice(0,step)}
        color="red" onAddWire={() => {}} onRemoveWire={() => {}} onMovePart={() => {}} />
    </div> : <>
      {(fullBoard || (!embedded && scope !== '電燈分路')) && children}
      {!fullBoard && (embedded || scope !== '控制箱') && <div className="light-study">
        <div className="mode-bar"><strong>{scope === '控制箱' ? '控制箱與插座' : '電燈分路'}</strong>
          {!embedded && <button disabled={!practice.length} onClick={() => update([])}>清除分路接線</button>}
        </div>
        {!embedded && <p className="draft-notice" role="status">{saveFailed ? '瀏覽器目前無法儲存分路接線。' : '分路草稿儲存在此瀏覽器。'}</p>}
        <div className="practical-workbench"><Workspace key={target.id} question={target} wires={scopedWires} color={color}
          issues={issues} checkFeedback={issues?.length === 0 ? '本區接線正確' : undefined}
          history={history && { ...history,
            undo: history.undo && (() => { history.undo?.(); setIssues(undefined); }),
            redo: history.redo && (() => { history.redo?.(); setIssues(undefined); }),
          }}
          onColor={setColor} onCheck={check} onMovePart={() => {}}
          onRemoveWire={remove}
          onAddWire={(from, to, c) => {
            if (embedded) { onAddWire(from, to, c); setIssues(undefined); }
            else update([...practice, {from, to, color:c, id:crypto.randomUUID(), createdAt:Date.now()}]);
          }} /></div>
      </div>}
    </>}
  </GuideContext.Provider>;
}
