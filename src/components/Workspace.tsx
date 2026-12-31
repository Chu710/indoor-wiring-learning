import { AlarmScene } from './AlarmScene';
import { useContext, useEffect, useRef, useState } from 'react';
import { GuideContext } from './GuideContext';
import type { WireControls } from './useWireHistory';
import type { Diagnostic } from '../practical/types';
import { wiringGuide } from '../practical/wiringGuide';
import type { B11Question, Wire, WireColor } from '../b11/types';
import { partVisualHeight } from '../b11/partGeometry';
import { cabinetGeometry } from '../practical/cabinetLayout';
import { cabinetPath, routeQ2MotorJumper, routeQ2MotorThroughConduit } from '../b11/wireway';
import { DeviceGraphic } from './DeviceGraphic';
import { CabinetScene, LoadConduits } from './CabinetScene';

interface Props {
  demo?: boolean;
  checkFeedback?: string;
  issues?: Diagnostic[];
  history?: WireControls;
  showTestLink?: boolean;
  question: B11Question;
  wires: Wire[];
  color: WireColor;
  answerVisible?: boolean;
  onColor?: (color: WireColor) => void;
  onCheck?: () => void;
  onAddWire: (from: string, to: string, color: WireColor) => void;
  onRemoveWire: (id: string) => void;
  onMovePart: (id: string, x: number, y: number) => void;
  onApplyLayout?: () => void;
}

function pinMeaning(label: string): string | null {
  const pole = /^P([123])([LT])$/.exec(label);
  if (pole) return `主${pole[1]}${pole[2] === 'L' ? '入' : '出'}`;
  const heater = /^H([12])([IO])$/.exec(label);
  if (heater) return `熱${heater[1]}${heater[2] === 'I' ? '入' : '出'}`;
  if (label === 'PE') return '接地';
  return null;
}

export function Workspace({ demo = false, checkFeedback, issues, history, showTestLink, question, wires, color, answerVisible = false, onColor, onCheck, onAddWire, onRemoveWire, onMovePart, onApplyLayout }: Props) {
  const layout = cabinetGeometry(question);
  const isMotorCabinet = layout.number === 2;
  const { height:stageHeight, vertical:verticalDucts, horizontal:horizontalDucts, compact:light } = layout;
  const movePartWithinStage = (id: string, x: number, y: number) => {
    const part = question.parts.find((item) => item.id === id);
    if (!part) return;
    const height = partVisualHeight(part);
    onMovePart(id, Math.max(0, Math.min(1380 - 108, x)), Math.max(0, Math.min(stageHeight - height, y)));
  };
  const [start, setStart] = useState<string | null>(null);
  const guided = useContext(GuideContext);
  const guide = guided ? wiringGuide(question, wires) : null;
  const next = guide?.next;
  const conflict = guide?.conflict;
  const [guideMessage, setGuideMessage] = useState('');
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    setStart(null); setGuideMessage(''); setPreview(false);
  }, [guided, next?.from, next?.to, conflict?.id]);
  const pointerOrigin = useRef<string | null>(null);
  const suppressClick = useRef<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const panRef = useRef(pan);
  panRef.current = pan;
  const [expanded, setExpanded] = useState(false);
  const manualZoom = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const panOrigin = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const clampPan = (x: number, y: number, scale: number) => {
    const viewport = scrollRef.current;
    if (!viewport) return { x: 0, y: 0 };
    const limitX = Math.max(0, (1380 * scale - viewport.clientWidth) / 2 + 24);
    const limitY = Math.max(0, (stageHeight * scale - viewport.clientHeight) / 2 + 24);
    return { x: Math.max(-limitX, Math.min(limitX, x)), y: Math.max(-limitY, Math.min(limitY, y)) };
  };
  const changeZoom = (step: number) => {
    manualZoom.current = true;
    const next = Math.max(0.1, Math.min(2.5, Math.round((zoom + step) * 100) / 100));
    setZoom(next);
    setPan((current) => clampPan(current.x, current.y, next));
  };
  const fitToView = () => {
    const scroll = scrollRef.current;
    if (!scroll || scroll.clientWidth < 100 || scroll.clientHeight < 100) return;
    manualZoom.current = false;
    setZoom(Math.max(0.1, Math.min(1, (scroll.clientWidth - 24) / 1380, (scroll.clientHeight - 24) / stageHeight)));
    setPan({ x: 0, y: 0 });
  };
  useEffect(() => {
    fitToView();
    const scroll = scrollRef.current;
    if (!scroll || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (!manualZoom.current) fitToView();
      else setPan((current) => clampPan(current.x, current.y, zoomRef.current));
    });
    observer.observe(scroll);
    return () => observer.disconnect();
  }, [stageHeight, expanded]);
  useEffect(() => {
    const canvas = scrollRef.current;
    if (!canvas) return;
    const wheelZoom = (event: WheelEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('.workspace-stage-frame')) return;
      event.preventDefault();
      const previous = zoomRef.current;
      const next = Math.max(0.1, Math.min(2.5, Math.round(previous * (event.deltaY < 0 ? 1.12 : 1 / 1.12) * 100) / 100));
      if (next === previous) return;
      const bounds = canvas.getBoundingClientRect();
      const cursorX = event.clientX - bounds.left - canvas.clientWidth / 2;
      const cursorY = event.clientY - bounds.top - canvas.clientHeight / 2;
      const nextPan = clampPan(
        cursorX - (cursorX - panRef.current.x) * next / previous,
        cursorY - (cursorY - panRef.current.y) * next / previous,
        next,
      );
      manualZoom.current = true;
      zoomRef.current = next;
      panRef.current = nextPan;
      setZoom(next);
      setPan(nextPan);
    };
    canvas.addEventListener('wheel', wheelZoom, { passive: false });
    return () => canvas.removeEventListener('wheel', wheelZoom);
  }, [stageHeight]);
  useEffect(() => {
    if (!expanded && !start) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (start) setStart(null);
      else setExpanded(false);
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [expanded, start]);
  const [selectedWire, setSelectedWire] = useState<string | null>(null);
  const [showAllWires, setShowAllWires] = useState(true);
  const [referenceNetIndex, setReferenceNetIndex] = useState(0);
  useEffect(() => { if (wires.length) setSelectedWire(wires[wires.length - 1].id); else setSelectedWire(null); }, [wires.length]);
  const locations = new Map(question.parts.flatMap((part) => part.terminals.map((pin) => [pin.id, { x: part.x + pin.x, y: part.y + pin.y }] as const)));
  const [issueIndex, setIssueIndex] = useState(0);
  useEffect(() => setIssueIndex(0), [issues]);
  const issue = issues?.[issueIndex];
  const locate = (pins: string[]) => {
    const canvas = scrollRef.current;
    const points = pins.flatMap(id => locations.get(id) ?? []);
    if (!canvas || !points.length || !canvas.clientWidth || !canvas.clientHeight) return;
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    const left = Math.min(...xs), right = Math.max(...xs);
    const top = Math.min(...ys), bottom = Math.max(...ys);
    const height = Math.min(canvas.clientHeight, window.innerHeight);
    const scale = Math.max(0.1, Math.min(1.75, (canvas.clientWidth - 24) / (right - left + 120),
      (height - 24) / (bottom - top + 120)));
    manualZoom.current = true;
    setZoom(scale);
    setPan(clampPan((1380 - left - right) * scale / 2, (stageHeight - top - bottom) * scale / 2, scale));
    if (!expanded) canvas.scrollIntoView?.({ block: 'center' });
  };
  const goToTest = () => {
    const panel = scrollRef.current?.closest('.practical-workbench')?.querySelector('.task-panel');
    setExpanded(false);
    requestAnimationFrame(() => {
      const actions = panel?.querySelector('.motor-actions, .liquid-actions');
      actions?.scrollIntoView?.({ block: 'center' });
      actions?.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true });
    });
  };
  const partLocations = new Map(question.parts.flatMap((part) => part.terminals.map((pin) => [pin.id, { x: part.x, y: part.y }] as const)));
  const pathBetween = (from: string, to: string, lane: number) => {
    const a = locations.get(from); const b = locations.get(to);
    const fromPart = partLocations.get(from); const toPart = partLocations.get(to);
    if (!a || !b || !fromPart || !toPart) return null;
    if (isMotorCabinet && from.startsWith('motor.') && to.startsWith('motor.')) {
      return routeQ2MotorJumper(a, b).map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
    }
    if (isMotorCabinet && (from.startsWith('motor.') || to.startsWith('motor.'))) {
      return routeQ2MotorThroughConduit(a, b, fromPart, toPart, lane, from.startsWith('motor.') ? 'from' : 'to')
        .map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
    }
    return cabinetPath(layout, from.split('.')[0], to.split('.')[0], a, b, fromPart, toPart, lane);
  };
  const focusedWire = demo ? wires[wires.length - 1] : wires.find((wire) => wire.id === selectedWire) ?? wires[wires.length - 1];
  const terminalName = (id: string) => {
    const part = question.parts.find((item) => item.terminals.some((pin) => pin.id === id));
    const index = part?.terminals.findIndex((pin) => pin.id === id) ?? -1;
    if (!part || index < 0) return id;
    const row = Math.floor(index / 2) + 1;
    const pin = part.terminals[index];
    const meaning = pinMeaning(pin.label);
    const position = isMotorCabinet && part.kind === 'terminal-block' ? `第 ${index + 1} 號端子` : `第 ${row} 排${index % 2 ? '右' : '左'}端`;
    return `${part.name}・${meaning ? `${meaning}（${pin.label}）` : pin.label}（${position}）`;
  };
  const connect = (from: string, to: string) => {
    if (guided && (!next || ![next.from, next.to].includes(from) || ![next.from, next.to].includes(to))) {
      setGuideMessage('請選亮起的端子，或按「結束引導」自由接線。');
      return;
    }
    if (from !== to && !wires.some(w => [w.from, w.to].includes(from) && [w.from, w.to].includes(to))) {
      onAddWire(from, to, next?.color ?? color);
    }
    setStart(null);
  };
  const chooseTerminal = (id: string) => {
    if (guided && (!next || ![next.from, next.to].includes(id))) {
      setGuideMessage('這個端子還用不到，請點亮起的端子。');
      return;
    }
    setGuideMessage('');
    if (!start) { setStart(id); return; }
    connect(start, id);
  };
  const previewPath = preview && next ? pathBetween(next.from, next.to, wires.length) : null;
  const guidePins = next ? [next.from, next.to] : conflict ? [conflict.from, conflict.to] : [];
  return <section className={`workspace-panel ${expanded ? 'workspace-expanded' : ''}`} aria-label="接線工作區">
    <div className="workspace-toolbar"><div className="workspace-heading"><h2>術科配線工作台</h2><span>{wires.length} 條線</span></div><div className="workspace-zoom" aria-label="接線畫面縮放"><button type="button" onClick={() => changeZoom(-0.15)} disabled={zoom <= 0.1}>縮小</button><span aria-label="目前縮放比例">{Math.round(zoom * 100)}%</span><button type="button" onClick={() => changeZoom(0.15)} disabled={zoom >= 2.5}>放大</button><button type="button" onClick={fitToView}>全圖</button><button type="button" hidden={demo} aria-pressed={expanded} onClick={() => { manualZoom.current = false; setExpanded((value) => !value); }}>{expanded ? '縮回畫面' : '放大接線區'}</button></div></div>
    <div className="workspace-tools">
    {(onColor || onCheck) && <div className="workspace-quick-tools" aria-label="常用接線工具">
      {onColor && !guided && <div className="workspace-color-tools"><span>線色</span>{(['red', 'white', 'black', 'green'] as const).map((item) => <button key={item} type="button" className={color === item ? 'selected' : ''} aria-label={`工作台${({ red: '紅', white: '白', black: '黑', green: '綠' } as const)[item]}色線`} aria-pressed={color === item} title={`${({ red: '紅', white: '白', black: '黑', green: '綠' } as const)[item]}色線`} onClick={() => onColor(item)}><i style={{ background: item }} /></button>)}</div>}
      {history && <div className="wire-history">
        <button type="button" disabled={!history.undo} onClick={() => { setStart(null); history.undo?.(); }}>{history.undoLabel}</button>
        <button type="button" disabled={!history.redo} onClick={() => { setStart(null); history.redo?.(); }}>重做</button>
      </div>}
      {start && <button type="button" onClick={() => setStart(null)}>取消起點</button>}
      {onCheck && <button type="button" className="primary workspace-check" onClick={() => { setStart(null); onCheck(); }}>檢查接線</button>}
    </div>}
    {issue && issues ? <div className={`wire-feedback ${issue.kind}`}>
      <div role="status">
        <strong>第 {issueIndex + 1} / {issues.length} 項 · {issue.message}</strong>
        <span>{issue.terminals.map(id => {
          const part = question.parts.find(p => p.terminals.some(t => t.id === id));
          const pin = part?.terminals.find(t => t.id === id);
          return part && pin ? part.name + ' ' + (pinMeaning(pin.label) ?? pin.label) : id;
        }).join('、')}</span>
      </div>
      <div className="wire-history">
        {issues.length > 1 && <>
          <button disabled={issueIndex === 0} onClick={() => { setIssueIndex(issueIndex - 1); if (expanded) locate(issues[issueIndex - 1].terminals); }}>上一項</button>
          <button disabled={issueIndex === issues.length - 1} onClick={() => { setIssueIndex(issueIndex + 1); if (expanded) locate(issues[issueIndex + 1].terminals); }}>下一項</button>
        </>}
        <button onClick={() => locate(issue.terminals)}>定位端子</button>
      </div>
    </div> : checkFeedback && <div className="wire-feedback pass">
      <strong role="status">{checkFeedback}</strong>
      {showTestLink && <button onClick={goToTest}>前往模擬測試</button>}
    </div>}
    {!demo && !light && !guided && <div className="layout-reference"><details className="workspace-help">
      <summary>接線與縮放說明</summary>
      <p>依序點兩個端子，或從一個端子拖到另一個端子。點「取消起點」可重新選擇。</p>
      <p>在配電箱上滾動滑鼠滾輪，或按「放大」「縮小」。拖曳空白處可移動畫面，按「全圖」回到原位。</p>
      <p>配電箱與管路為教學示意，實物仍須依官方圖與現場器材核對。</p>
    </details>{onApplyLayout && <button type="button" onClick={onApplyLayout}>重排箱內器材</button>}</div>}
    {guide ? <div className="wiring-guide" aria-label="跟著接線">
      {conflict ? <>
        <strong role="status">先修正這條線的端子或線色</strong>
        <span>{terminalName(conflict.from)} → {terminalName(conflict.to)}</span>
        <button onClick={() => onRemoveWire(conflict.id)}>移除這條線</button>
      </> : next ? <>
        <div className="guide-caption" role="status">
          <strong>已接通 {guide.done} / {guide.total}</strong>
          <span>{start ? '再點另一端' : '依序點下方兩個按鈕，或點圖上亮起的端子'} · 自動選用{({red:'紅',green:'綠',white:'白',black:'黑'})[next.color]}線</span>
          {guideMessage && <span className="guide-feedback">{guideMessage}</span>}
        </div>
        {guidePins.map((id, i) => <button key={id} className="guide-pin" aria-pressed={start === id}
          onClick={() => chooseTerminal(id)}><b>{start === id ? '✓' : i+1}</b>{terminalName(id)}</button>)}
        <button onClick={() => locate(guidePins)}>定位引導端子</button>
        <button aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? '隱藏走線' : '預覽走線'}</button>
      </> : <strong role="status">{checkFeedback ? '本區已接通。' : '本區已接通，請按「檢查接線」確認結果。'}</strong>}
    </div> : <div className="connection-status" role="status">{demo ? "示範中，亮起的是這條線的兩端。按「換我跟著接」可從尚未接通的地方開始。" : start ? `已選起點：${terminalName(start)}。請點第二個器材端子完成接線。` : '選第一個器材端子開始接線。'}</div>}
    <div hidden={guided} className="wire-view-controls"><strong>{focusedWire ? `${terminalName(focusedWire.from)} → ${terminalName(focusedWire.to)}` : '尚未接線'}</strong>{focusedWire && !demo && <button type="button" onClick={() => locate([focusedWire.from, focusedWire.to])}>定位這條線</button>}<button type="button" onClick={() => setShowAllWires((value) => !value)}>{showAllWires ? '只看選取的線' : '顯示全部電線'}</button></div>
    {answerVisible && <div className="reference-view-controls"><button type="button" disabled={referenceNetIndex === 0} onClick={() => setReferenceNetIndex((index) => index - 1)}>上一組參考節點</button><strong>參考第 {referenceNetIndex + 1} / {question.referenceNets.length} 組：{question.referenceNets[referenceNetIndex].map(terminalName).join('、')}</strong><button type="button" disabled={referenceNetIndex === question.referenceNets.length - 1} onClick={() => setReferenceNetIndex((index) => index + 1)}>下一組參考節點</button></div>}
    </div>
    <div className="workspace-scroll" ref={scrollRef} aria-label="接線畫布" onPointerDown={(event) => {
      if (event.target instanceof Element && event.target.closest('.circuit-part, button, .wire-list')) return;
      panOrigin.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }} onPointerMove={(event) => {
      const origin = panOrigin.current;
      if (!origin) return;
      setPan(clampPan(origin.panX + event.clientX - origin.x, origin.panY + event.clientY - origin.y, zoom));
    }} onPointerUp={() => { panOrigin.current = null; }} onPointerCancel={() => { panOrigin.current = null; }}><div className="workspace-stage-frame" style={{ width: 1380, height: stageHeight, left: `calc(50% + ${pan.x}px)`, top: `calc(50% + ${pan.y}px)`, transform: `translate(-50%, -50%) scale(${zoom})` }}><div className={`workspace-stage ${light ? 'lighting-stage' : ''} motor-cabinet-stage`} aria-label="元件放置區" style={{ height: stageHeight }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault();
      const id = event.dataTransfer.getData('text/plain');
      if (!question.parts.some((part) => part.id === id)) return;
      const box = event.currentTarget.getBoundingClientRect();
      movePartWithinStage(id, (event.clientX - box.left) / zoom, (event.clientY - box.top) / zoom);
    }}>
      <div className="cabinet-zone" aria-label="箱內配線盤"><strong>箱內配線盤</strong></div>
      <div className="external-zone" aria-label="箱外操作與負載"><strong>箱外操作與負載</strong></div>
      <CabinetScene layout={layout} />
      {layout.number === 3 && <AlarmScene />}
      {layout.pipes.size > 0 && <LoadConduits layout={layout} />}
      {isMotorCabinet && <svg className="conduit-layer" viewBox="0 0 1380 1250" aria-label="配電箱下方 PVC 管與金屬管" role="img">
        <defs><linearGradient id="pvc-conduit" x2="1" y2="0"><stop stopColor="#d9e6e9"/><stop offset=".45" stopColor="#f5faf8"/><stop offset="1" stopColor="#a7bdc5"/></linearGradient><linearGradient id="metal-conduit" x2="1" y2="0"><stop stopColor="#627783"/><stop offset=".45" stopColor="#a3b4bb"/><stop offset="1" stopColor="#465b68"/></linearGradient></defs>
        <g className="conduit-underlay"><path d="M 130 915 V 1120 H 210"/><path className="motor-conduit" d="M 873 915 V 1010"/><path d="M 1180 915 V 1000 H 1050"/></g>
        <g className="conduit-pvc"><path d="M 130 915 V 1120 H 210"/></g>
        <g className="conduit-metal"><path className="motor-conduit" d="M 873 915 V 1010"/><path d="M 1180 915 V 1000 H 1050"/></g>
        <g className="conduit-clamps">{[[130,950],[130,1050],[873,960],[1180,960],[1110,1000]].map(([x,y]) => <g key={`${x}-${y}`}><rect x={x-11} y={y-6} width="22" height="12" rx="2"/><circle cx={x-7} cy={y} r="2"/><circle cx={x+7} cy={y} r="2"/></g>)}</g>
        <g className="conduit-couplers">{[[130,928],[130,1100],[873,928],[1180,928],[1050,1000]].map(([x,y]) => <g key={`${x}-${y}`}><rect x={x-17} y={y-9} width="34" height="18" rx="3"/><path d={`M ${x-10} ${y-7} V ${y+7} M ${x+10} ${y-7} V ${y+7}`}/></g>)}</g>
        <g className="conduit-boxes"><rect x="196" y="1095" width="75" height="52" rx="4"/><rect x="1018" y="976" width="78" height="58" rx="5"/>{[[214,1120],[252,1120],[1038,1005],[1078,1005]].map(([x,y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="6"/>)}</g>
        <text x="135" y="1180">PVC 管</text><text x="852" y="1180">金屬管</text>
      </svg>}
      <svg className="wireway-layer" viewBox={`0 0 1380 ${stageHeight}`} aria-label="配線線槽" role="img">
        <defs><pattern id="slot-horizontal" width="12" height="32" patternUnits="userSpaceOnUse"><rect width="12" height="32" fill="#59676b"/><rect x="4" y="4" width="5" height="24" rx="1" fill="#26343a"/></pattern><pattern id="slot-vertical" width="28" height="12" patternUnits="userSpaceOnUse"><rect width="28" height="12" fill="#59676b"/><rect x="4" y="4" width="20" height="5" rx="1" fill="#26343a"/></pattern></defs>
        {horizontalDucts.map((center) => <rect data-fixed-wireway="horizontal" key={`h-${center}`} x="29" y={center - 16} width="1321" height="32" rx="3" fill="url(#slot-horizontal)" />)}
        {verticalDucts.map((center) => <rect data-fixed-wireway="vertical" key={`v-${center}`} x={center - 14} y="77" width="28" height={layout.bottom - 84} rx="3" fill="url(#slot-vertical)" />)}
      </svg>
      <svg className="wire-layer" viewBox={`0 0 1380 ${stageHeight}`} aria-label="電線">
        {question.fixedConnections.map(([from, to], lane) => {
          const path = pathBetween(from, to, lane);
          return path && <path key={from} d={path} fill="none" stroke="#455469" strokeDasharray="6 4" strokeWidth="2.5" pointerEvents="none" />;
        })}
        {answerVisible && <g aria-label="參考接線圖層" className="reference-wires">{question.referenceNets[referenceNetIndex].slice(1).map((id) => {
          const path = pathBetween(question.referenceNets[referenceNetIndex][0], id, referenceNetIndex);
          return path ? <path key={`${referenceNetIndex}-${id}`} d={path} fill="none" stroke="#61d8ed" strokeWidth="2" strokeDasharray="5 5" /> : null;
        })}</g>}
        {wires.map((wire, index) => {
          const path = pathBetween(wire.from, wire.to, index);
          if (!path || (!showAllWires && wire.id !== focusedWire?.id)) return null;
          return <g key={wire.id} role="button" tabIndex={0} opacity={wire.id === focusedWire?.id ? 1 : 0.6} aria-label={`選取 ${terminalName(wire.from)} 至 ${terminalName(wire.to)} 的線`} onClick={() => !demo && setSelectedWire(wire.id)} onKeyDown={(event) => { if (event.key === 'Enter') setSelectedWire(wire.id); if (event.key === 'Delete') onRemoveWire(wire.id); }}>
            <path d={path} fill="none" stroke="transparent" strokeWidth="16" />
            <path d={path} fill="none" stroke={wire.color} strokeWidth={focusedWire?.id === wire.id ? 5 : 3} className="visible-wire" />
          </g>;
        })}
        {previewPath && <path className="guide-preview" d={previewPath} fill="none" stroke="#13e7ff" strokeWidth="5" strokeDasharray="9 6" pointerEvents="none" />}
      </svg>
      {isMotorCabinet && <svg className="conduit-rim-layer" viewBox="0 0 1380 1250" aria-hidden="true">
        <path d="M 850 915 V 1010 M 896 915 V 1010" fill="none" stroke="#e1e8e5" strokeWidth="4" />
        <path d="M 852 916 V 1008 M 894 916 V 1008" fill="none" stroke="#42545a" strokeWidth="2" />
      </svg>}
      {question.parts.map((part) => <div key={part.id} className={`circuit-part ${part.kind}`} style={{ left: part.x, top: part.y, height: partVisualHeight(part) }}>
        <DeviceGraphic part={part} />
        <div className="part-title" draggable={!demo && !light} onDragEnd={(event) => {
          const box = event.currentTarget.closest('.workspace-stage')?.getBoundingClientRect();
          if (box && event.clientX && event.clientY) movePartWithinStage(part.id, (event.clientX - box.left) / zoom, (event.clientY - box.top) / zoom);
        }}>{part.name}</div>
        {part.terminals.map((pin) => <button disabled={demo} key={pin.id} type="button" data-issue={issue?.terminals.includes(pin.id) || undefined} data-guide={guidePins.includes(pin.id) ? (conflict ? '!' : guidePins.indexOf(pin.id)+1) : undefined} className={`terminal ${start === pin.id ? 'active' : ''} ${!guided && focusedWire && [focusedWire.from, focusedWire.to].includes(pin.id) ? 'focused-terminal' : ''}`} style={{ left: pin.x - 13, top: pin.y - 13 }} aria-label={pin.id} title={pin.id}
          onClick={() => { if (suppressClick.current === pin.id) { suppressClick.current = null; return; } chooseTerminal(pin.id); }}
          onPointerDown={() => { pointerOrigin.current = pin.id; }}
          onPointerUp={() => {
            const origin = pointerOrigin.current;
            pointerOrigin.current = null;
            if (origin && origin !== pin.id) {
              connect(origin, pin.id);
              suppressClick.current = pin.id;
              window.setTimeout(() => { if (suppressClick.current === pin.id) suppressClick.current = null; }, 0);
            }
          }} onPointerCancel={() => { pointerOrigin.current = null; }}><span>{pinMeaning(pin.label) ?? pin.label}</span></button>)}
      </div>)}
    </div></div></div>
    {!demo && selectedWire && <button className="delete-wire" onClick={() => { onRemoveWire(selectedWire); setSelectedWire(null); }}>刪除選取的電線</button>}
    <div hidden={demo} className="wire-list" aria-label="已接電線">{wires.map((wire, index) => <div className={`wire-list-row ${focusedWire?.id === wire.id ? 'active' : ''}`} key={wire.id}><button type="button" className="wire-focus" onClick={() => setSelectedWire(wire.id)} aria-label={`查看第 ${index + 1} 條線：${terminalName(wire.from)}至${terminalName(wire.to)}`}><i style={{ background: wire.color }} />{index + 1}. {terminalName(wire.from)} → {terminalName(wire.to)}</button><button type="button" className="wire-remove" onClick={() => onRemoveWire(wire.id)} aria-label={`刪除 ${wire.from} 至 ${wire.to} 的線`}>刪除</button></div>)}</div>
  </section>;
}

