import { AlarmScene, alarmColumns, alarmRows, motorPipe } from './AlarmScene';
import { useEffect, useRef, useState } from 'react';
import type { B11Question, Wire, WireColor } from '../b11/types';
import { partVisualHeight } from '../b11/partGeometry';
import { routeThroughWireway, horizontalWirewayCenters, verticalWirewayCenters, q2HorizontalWireways, q2VerticalWireways, routeQ2MotorJumper, routeQ2MotorThroughConduit, wirewayPath } from '../b11/wireway';
import { DeviceGraphic } from './DeviceGraphic';
import { CabinetScene } from './CabinetScene';

interface Props {
  demo?: boolean;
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

export function Workspace({ demo = false, question, wires, color, answerVisible = false, onColor, onCheck, onAddWire, onRemoveWire, onMovePart, onApplyLayout }: Props) {
  const isLargeQuestion = 'number' in question && typeof question.number === 'number' && question.number >= 4;
  const isMotorCabinet = question.id === 'b11-q2-internal-wireway-v5';
  const alarm = question.id === 'b11-q3-motor-fault-alarm';
  const light = question.id === 'light-study';
  const stageHeight = light ? 410 : alarm ? 1160 : isMotorCabinet ? 1250 : isLargeQuestion ? 1000 : 900;
  const verticalDucts = light ? [65, 228, 390, 552, 714, 876, 1038, 1200, 1360] : alarm ? alarmColumns : isMotorCabinet ? q2VerticalWireways : verticalWirewayCenters;
  const horizontalDucts = light ? [72, 330] : alarm ? alarmRows : isMotorCabinet ? q2HorizontalWireways : horizontalWirewayCenters;
  const movePartWithinStage = (id: string, x: number, y: number) => {
    const part = question.parts.find((item) => item.id === id);
    if (!part) return;
    const height = partVisualHeight(part);
    onMovePart(id, Math.max(0, Math.min(1380 - 108, x)), Math.max(0, Math.min(stageHeight - height, y)));
  };
  const [start, setStart] = useState<string | null>(null);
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
    if (!expanded) return;
    const onEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setExpanded(false); };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [expanded]);
  const [selectedWire, setSelectedWire] = useState<string | null>(null);
  const [showAllWires, setShowAllWires] = useState(true);
  const [referenceNetIndex, setReferenceNetIndex] = useState(0);
  useEffect(() => { if (wires.length) setSelectedWire(wires[wires.length - 1].id); else setSelectedWire(null); }, [wires.length]);
  const locations = new Map(question.parts.flatMap((part) => part.terminals.map((pin) => [pin.id, { x: part.x + pin.x, y: part.y + pin.y }] as const)));
  const partLocations = new Map(question.parts.flatMap((part) => part.terminals.map((pin) => [pin.id, { x: part.x, y: part.y }] as const)));
  const pathBetween = (from: string, to: string, lane: number) => {
    const a = locations.get(from); const b = locations.get(to);
    const fromPart = partLocations.get(from); const toPart = partLocations.get(to);
    if (!a || !b || !fromPart || !toPart) return null;
    if (alarm && (from.startsWith('motor.') || to.startsWith('motor.'))) {
      const reverse = from.startsWith('motor.');
      if (reverse && to.startsWith('motor.')) return routeQ2MotorJumper(a,b).map((p,i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ');
      const end = reverse ? a : b;
      const entry = { x: motorPipe, y: 837 };
      const lead = routeThroughWireway(reverse ? b : a, entry, reverse ? toPart : fromPart, entry, lane, alarmColumns, [837]).slice(0, -1);
      const pipeX = lead[lead.length - 1].x;
      return [...lead, { x: pipeX, y: end.y }, end].map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" ");
    }
    if (isMotorCabinet && from.startsWith('motor.') && to.startsWith('motor.')) {
      return routeQ2MotorJumper(a, b).map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
    }
    if (isMotorCabinet && (from.startsWith('motor.') || to.startsWith('motor.'))) {
      return routeQ2MotorThroughConduit(a, b, fromPart, toPart, lane, from.startsWith('motor.') ? 'from' : 'to')
        .map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
    }
    return wirewayPath(a, b, fromPart, toPart, lane, verticalDucts, horizontalDucts);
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
  const chooseTerminal = (id: string) => {
    if (!start) { setStart(id); return; }
    if (start !== id && !wires.some((wire) => [wire.from, wire.to].includes(start) && [wire.from, wire.to].includes(id))) onAddWire(start, id, color);
    setStart(null);
  };
  return <section className={`workspace-panel ${expanded ? 'workspace-expanded' : ''}`} aria-label="接線工作區">
    <div className="workspace-toolbar"><div className="workspace-heading"><h2>術科配線工作台</h2><span>{wires.length} 條線</span></div><div className="workspace-zoom" aria-label="接線畫面縮放"><button type="button" onClick={() => changeZoom(-0.15)} disabled={zoom <= 0.1}>縮小</button><span aria-label="目前縮放比例">{Math.round(zoom * 100)}%</span><button type="button" onClick={() => changeZoom(0.15)} disabled={zoom >= 2.5}>放大</button><button type="button" onClick={fitToView}>全圖</button><button type="button" hidden={demo} aria-pressed={expanded} onClick={() => { manualZoom.current = false; setExpanded((value) => !value); }}>{expanded ? '縮回畫面' : '放大接線區'}</button></div></div>
    {(onColor || onCheck) && <div className="workspace-quick-tools" aria-label="常用接線工具">{onColor && <div className="workspace-color-tools"><span>線色</span>{(['red', 'white', 'black', 'green'] as const).map((item) => <button key={item} type="button" className={color === item ? 'selected' : ''} aria-label={`工作台${({ red: '紅', white: '白', black: '黑', green: '綠' } as const)[item]}色線`} aria-pressed={color === item} title={`${({ red: '紅', white: '白', black: '黑', green: '綠' } as const)[item]}色線`} onClick={() => onColor(item)}><i style={{ background: item }} /></button>)}</div>}{onCheck && <button type="button" className="primary workspace-check" onClick={onCheck}>檢查接線</button>}</div>}
    {!demo && !light && <div className="layout-reference"><p className="workspace-help">滑鼠停在配電箱圖上時，滾輪可放大縮小；停在周圍空白處時，可正常捲動頁面。拖曳空白處可移動畫布。點第一個器材端子，再點第二個端子即可接線；也可從端子中心拖到另一個端子。下方可單獨追蹤每條線。{(alarm || isMotorCabinet) && ' 配電箱與管路為教學示意，實物仍須依官方圖與現場器材核對。'}</p>{onApplyLayout && <button type="button" onClick={onApplyLayout}>重排箱內器材</button>}</div>}
    <div className="connection-status" role="status">{demo ? "示範模式 · 目前接線的兩端會亮起，回到練習即可自行接線。" : start ? `已選起點：${terminalName(start)}。請點第二個器材端子完成接線。` : '選第一個器材端子開始接線。'}</div>
    <div className="wire-view-controls"><strong>{focusedWire ? `${terminalName(focusedWire.from)} → ${terminalName(focusedWire.to)}` : '尚未接線'}</strong><button type="button" onClick={() => setShowAllWires((value) => !value)}>{showAllWires ? '只看選取的線' : '顯示全部電線'}</button></div>
    {answerVisible && <div className="reference-view-controls"><button type="button" disabled={referenceNetIndex === 0} onClick={() => setReferenceNetIndex((index) => index - 1)}>上一組參考節點</button><strong>參考第 {referenceNetIndex + 1} / {question.referenceNets.length} 組：{question.referenceNets[referenceNetIndex].map(terminalName).join('、')}</strong><button type="button" disabled={referenceNetIndex === question.referenceNets.length - 1} onClick={() => setReferenceNetIndex((index) => index + 1)}>下一組參考節點</button></div>}
    <div className="workspace-scroll" ref={scrollRef} aria-label="接線畫布" onPointerDown={(event) => {
      if (event.target instanceof Element && event.target.closest('.circuit-part, button, .wire-list')) return;
      panOrigin.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }} onPointerMove={(event) => {
      const origin = panOrigin.current;
      if (!origin) return;
      setPan(clampPan(origin.panX + event.clientX - origin.x, origin.panY + event.clientY - origin.y, zoom));
    }} onPointerUp={() => { panOrigin.current = null; }} onPointerCancel={() => { panOrigin.current = null; }}><div className="workspace-stage-frame" style={{ width: 1380, height: stageHeight, left: `calc(50% + ${pan.x}px)`, top: `calc(50% + ${pan.y}px)`, transform: `translate(-50%, -50%) scale(${zoom})` }}><div className={`workspace-stage ${light ? 'lighting-stage' : ''} ${alarm ? 'alarm-stage' : ''} ${isLargeQuestion ? 'q4-stage' : ''} ${isMotorCabinet ? 'motor-cabinet-stage' : ''}`} aria-label="元件放置區" style={{ height: stageHeight }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault();
      const id = event.dataTransfer.getData('text/plain');
      if (!question.parts.some((part) => part.id === id)) return;
      const box = event.currentTarget.getBoundingClientRect();
      movePartWithinStage(id, (event.clientX - box.left) / zoom, (event.clientY - box.top) / zoom);
    }}>
      <div className="cabinet-zone" aria-label="箱內配線盤"><strong>箱內配線盤</strong></div>
      <div className="external-zone" aria-label="箱外操作與負載"><strong>箱外操作與負載</strong></div>
      {alarm && <AlarmScene />}
      {isMotorCabinet && <CabinetScene />}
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
        {isMotorCabinet && <defs><pattern id="slot-horizontal" width="12" height="32" patternUnits="userSpaceOnUse"><rect width="12" height="32" fill="#59676b"/><rect x="4" y="4" width="5" height="24" rx="1" fill="#26343a"/></pattern><pattern id="slot-vertical" width="28" height="12" patternUnits="userSpaceOnUse"><rect width="28" height="12" fill="#59676b"/><rect x="4" y="4" width="20" height="5" rx="1" fill="#26343a"/></pattern></defs>}
        {!alarm && horizontalDucts.map((center) => <rect data-fixed-wireway="horizontal" key={`h-${center}`} x="29" y={center - 16} width="1321" height="32" rx="3" fill={isMotorCabinet ? 'url(#slot-horizontal)' : undefined} />)}
        {!alarm && verticalDucts.map((center) => <rect data-fixed-wireway="vertical" key={`v-${center}`} x={center - 14} y="29" width="28" height={isMotorCabinet ? 858 : stageHeight - 53} rx="3" fill={isMotorCabinet ? 'url(#slot-vertical)' : undefined} />)}
      </svg>
      <svg className="wire-layer" viewBox={`0 0 1380 ${stageHeight}`} aria-label="電線">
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
        {part.terminals.map((pin) => <button disabled={demo} key={pin.id} type="button" className={`terminal ${start === pin.id ? 'active' : ''} ${focusedWire && [focusedWire.from, focusedWire.to].includes(pin.id) ? 'focused-terminal' : ''}`} style={{ left: pin.x - 13, top: pin.y - 13 }} aria-label={pin.id} title={pin.id}
          onClick={() => { if (suppressClick.current === pin.id) { suppressClick.current = null; return; } chooseTerminal(pin.id); }}
          onPointerDown={() => { pointerOrigin.current = pin.id; }}
          onPointerUp={() => {
            const origin = pointerOrigin.current;
            pointerOrigin.current = null;
            if (origin && origin !== pin.id) {
              if (!wires.some((wire) => [wire.from, wire.to].includes(origin) && [wire.from, wire.to].includes(pin.id))) onAddWire(origin, pin.id, color);
              suppressClick.current = pin.id;
              window.setTimeout(() => { if (suppressClick.current === pin.id) suppressClick.current = null; }, 0);
              setStart(null);
            }
          }} onPointerCancel={() => { pointerOrigin.current = null; }}><span>{pinMeaning(pin.label) ?? pin.label}</span></button>)}
      </div>)}
    </div></div></div>
    {!demo && selectedWire && <button className="delete-wire" onClick={() => { onRemoveWire(selectedWire); setSelectedWire(null); }}>刪除選取的電線</button>}
    <div hidden={demo} className="wire-list" aria-label="已接電線">{wires.map((wire, index) => <div className={`wire-list-row ${focusedWire?.id === wire.id ? 'active' : ''}`} key={wire.id}><button type="button" className="wire-focus" onClick={() => setSelectedWire(wire.id)} aria-label={`查看第 ${index + 1} 條線：${terminalName(wire.from)}至${terminalName(wire.to)}`}><i style={{ background: wire.color }} />{index + 1}. {terminalName(wire.from)} → {terminalName(wire.to)}</button><button type="button" className="wire-remove" onClick={() => onRemoveWire(wire.id)} aria-label={`刪除 ${wire.from} 至 ${wire.to} 的線`}>刪除</button></div>)}</div>
  </section>;
}

