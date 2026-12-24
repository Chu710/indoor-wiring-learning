import { getBrowserStorage } from '../b11/session';
import { useEffect, useState, type ReactNode } from 'react';
import { b11Question4 } from '../practical/q4/question';
import type { PracticalQuestion, WiringQuestion, Wire, WireColor } from '../practical/types';
import { validatePracticalWiring } from '../practical/validate';
import { Workspace } from './Workspace';

const scopes = ['控制箱', '電燈分路', '全部配線'] as const;
type Scope = typeof scopes[number];
const ids = ['panel-main','light-breaker','switch-a','switch-b','light'];
const points = [[94,120],[256,120],[418,120],[742,120],[1066,120]];
export const lighting: WiringQuestion = {
  id: 'light-study', title: '電燈分路', source: b11Question4.source,
  parts: ids.map((id,i) => {
    const part = b11Question4.parts.find(p => p.id === id)!;
    return { ...part, x: points[i][0], y: points[i][1],
      terminals: part.terminals.filter(t => id !== 'panel-main' || ['T','TN'].includes(t.label)) };
  }),
  referenceNets: b11Question4.referenceNets.map(net => net.filter(pin =>
    ids.includes(pin.split('.')[0]))).filter(net => net.length > 1),
  fixedConnections: [], dangerPairs: [['panel-main.T','panel-main.TN']],
};

export function sequence(q: WiringQuestion): Wire[] {
  return q.referenceNets.flatMap(net => net.slice(1).map((to,i): Wire => ({
    from: net[i], to, id: 'demo-' + to, createdAt: 0,
    color: net.includes('earth.PE') ? 'green' : net.includes('light.N') ? 'white' : 'red',
  })));
}

const draftKey = 'alarm-lighting-practice-v1';
export function restoreLighting(raw: string | null): Wire[] {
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

export function AlarmModes({question, children}: {question: PracticalQuestion; children: ReactNode}) {
  const [storage] = useState(() => getBrowserStorage(() => window.localStorage));
  const [saveFailed, setSaveFailed] = useState(false);
  const [speed, setSpeed] = useState(1250);
  const [scope, setScope] = useState<Scope>('控制箱');
  const [demo, setDemo] = useState(false);
  const [step, setStep] = useState(1);
  const [paused, setPaused] = useState(false);
  const [color, setColor] = useState<WireColor>('red');
  const [practice, setPractice] = useState<Wire[]>(() => { try { return restoreLighting(storage?.getItem(draftKey) ?? null); } catch { return []; } });
  const [result, setResult] = useState('');
  useEffect(() => {
    try {
      if (!storage) { setSaveFailed(true); return; }
      storage.setItem(draftKey, JSON.stringify(practice));
      setSaveFailed(false);
    } catch { setSaveFailed(true); }
  }, [practice, storage]);
  const controls = scope === '電燈分路' ? [] : sequence(question);
  const lights = scope === '控制箱' ? [] : sequence(lighting);
  const total = controls.length + lights.length;
  const showingLight = step > controls.length;
  const current = showingLight ? lights[step-controls.length-1] : controls[step-1];
  const currentQuestion = showingLight ? lighting : question;
  const describe = (id: string) => {
    const part = currentQuestion.parts.find(p => p.terminals.some(t => t.id === id));
    return part ? part.name + ' · ' + id.split('.')[1] : id;
  };
  useEffect(() => {
    if (!demo || paused || step >= total) return;
    const timer = window.setTimeout(() => setStep(s => s + 1), 1250);
    return () => window.clearTimeout(timer);
  }, [demo, paused, step, total, scope, speed]);
  const update = (next: Wire[]) => { setPractice(next); setResult(''); };
  const check = () => {
    const issues = validatePracticalWiring(lighting, practice);
    setResult(issues.length ? issues[0].message + '　' + issues[0].terminals.join('、') : '電燈分路接線正確');
  };
  return <>
    <div className="mode-bar">
      {['練習','示範'].map((label,i) => <select key={label} aria-label={label} className={demo === Boolean(i) ? 'current' : ''} value="" onChange={e => {
        setScope(e.target.value as Scope); setDemo(Boolean(i)); setPaused(false); setStep(1);
      }}><option disabled value="">{label}</option>{scopes.map(s => <option key={s}>{s}</option>)}</select>)}
      <strong>{scope} · {demo ? '示範' : '練習'}</strong>
      {demo && <>
        <span>{showingLight ? '電燈分路' : '控制箱'}　{step} / {total}</span>
        <button disabled={step === 1} onClick={() => {setPaused(true); setStep(step-1);}}>上一步</button>
        <button onClick={() => {if(step === total) setStep(1); setPaused(step === total ? false : !paused);}}>{step === total ? '重播' : paused ? '繼續' : '暫停'}</button>
        <button disabled={step === total} onClick={() => {setPaused(true); setStep(step+1);}}>下一步</button>
        <button onClick={() => setDemo(false)}>回到練習</button>
      </>}
    </div>
    {scope !== '控制箱' && <p>電燈分路為第四題延伸練習，從總開關出線端開始，獨立檢查，不計入第三題成績。接線會儲存在此裝置的瀏覽器中。</p>}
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
      <Workspace key={showingLight ? 'light' : 'control'} demo question={showingLight ? lighting : question}
        wires={showingLight ? lights.slice(0,step-controls.length) : controls.slice(0,step)}
        color="red" onAddWire={() => {}} onRemoveWire={() => {}} onMovePart={() => {}} />
    </div> : <>
      {scope !== '電燈分路' && children}
      {scope !== '控制箱' && <div className="light-study">
        <div className="mode-bar"><strong>電燈分路 · 兩只三路開關</strong>
          <button disabled={!practice.length} onClick={() => update(practice.slice(0,-1))}>復原上一條</button><button disabled={!practice.length} onClick={() => update([])}>清除分路接線</button><span role="status">{result}</span></div>
        <p className="draft-notice" role="status">{saveFailed ? "瀏覽器無法儲存，離開前請保留目前頁面。" : "分路接線已自動儲存於此裝置，重新開啟可繼續練習。"}</p>
        <div className="practical-workbench"><Workspace question={lighting} wires={practice} color={color}
          onColor={setColor} onCheck={check} onMovePart={() => {}}
          onRemoveWire={id => update(practice.filter(w => w.id !== id))}
          onAddWire={(from,to,c) => update([...practice,{from,to,color:c,id:crypto.randomUUID(),createdAt:Date.now()}])} /></div>
      </div>}
    </>}
  </>;
}


