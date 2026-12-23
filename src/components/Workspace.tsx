import { useEffect, useRef, useState } from 'react';
import type { B11Question, Wire, WireColor } from '../b11/types';
import { horizontalWirewayCenters, verticalWirewayCenters, wirewayPath } from '../b11/wireway';
import { DeviceGraphic } from './DeviceGraphic';
import { CabinetScene } from './CabinetScene';

interface Props {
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

export function Workspace({ question, wires, color, answerVisible = false, onColor, onCheck, onAddWire, onRemoveWire, onMovePart, onApplyLayout }: Props) {
  const isLargeQuestion = 'number' in question && typeof question.number === 'number' && question.number >= 4;
  const isMotorCabinet = question.id === 'b11-q2-internal-wireway-v5';
  const stageHeight = isMotorCabinet ? 1120 : isLargeQuestion ? 1000 : 900;
  const movePartWithinStage = (id: string, x: number, y: number) => {
    const part = question.parts.find((item) => item.id === id);
    if (!part) return;
    const height = Math.max(84, 60 + Math.ceil(part.terminals.length / 2) * 24);
    onMovePart(id, Math.max(0, Math.min(1380 - 108, x)), Math.max(0, Math.min(stageHeight - height, y)));
  };
  const [start, setStart] = useState<string | null>(null);
  const pointerOrigin = useRef<string | null>(null);
  const suppressClick = useRef<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fitToView = () => {
    const scroll = scrollRef.current;
    if (!scroll || scroll.clientWidth < 100) return;
    setZoom(Math.max(0.55, Math.min(1, (scroll.clientWidth - 24) / 1380, (scroll.clientHeight - 24) / stageHeight)));
  };
  useEffect(() => {
    fitToView();
    const scroll = scrollRef.current;
    if (!scroll || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => fitToView());
    observer.observe(scroll);
    return () => observer.disconnect();
  }, [stageHeight]);
  const [selectedWire, setSelectedWire] = useState<string | null>(null);
  const [showAllWires, setShowAllWires] = useState(true);
  const [referenceNetIndex, setReferenceNetIndex] = useState(0);
  useEffect(() => { if (wires.length) setSelectedWire(wires[wires.length - 1].id); else setSelectedWire(null); }, [wires.length]);
  const locations = new Map(question.parts.flatMap((part) => part.terminals.map((pin) => [pin.id, { x: part.x + pin.x, y: part.y + pin.y }] as const)));
  const partLocations = new Map(question.parts.flatMap((part) => part.terminals.map((pin) => [pin.id, { x: part.x, y: part.y }] as const)));
  const pathBetween = (from: string, to: string, lane: number) => {
    const a = locations.get(from); const b = locations.get(to);
    const fromPart = partLocations.get(from); const toPart = partLocations.get(to);
    return a && b && fromPart && toPart ? wirewayPath(a, b, fromPart, toPart, lane) : null;
  };
  const focusedWire = wires.find((wire) => wire.id === selectedWire) ?? wires[wires.length - 1];
  const terminalName = (id: string) => {
    const part = question.parts.find((item) => item.terminals.some((pin) => pin.id === id));
    const index = part?.terminals.findIndex((pin) => pin.id === id) ?? -1;
    if (!part || index < 0) return id;
    const row = Math.floor(index / 2) + 1;
    const pin = part.terminals[index];
    const meaning = pinMeaning(pin.label);
    return `${part.name}・${meaning ? `${meaning}（${pin.label}）` : pin.label}（第 ${row} 排${index % 2 ? '右' : '左'}端）`;
  };
  const chooseTerminal = (id: string) => {
    if (!start) { setStart(id); return; }
    if (start !== id && !wires.some((wire) => [wire.from, wire.to].includes(start) && [wire.from, wire.to].includes(id))) onAddWire(start, id, color);
    setStart(null);
  };
  return <section className="workspace-panel" aria-label="接線工作區">
    <div className="workspace-toolbar"><div className="workspace-heading"><h2>術科配線工作台</h2><span>{wires.length} 條線</span></div><div className="workspace-zoom"><button type="button" onClick={() => setZoom(Math.max(0.55, Math.round((zoom - 0.1) * 100) / 100))}>縮小</button><button type="button" onClick={() => setZoom(Math.min(1.5, Math.round((zoom + 0.1) * 100) / 100))}>放大</button><button type="button" onClick={fitToView}>全圖</button></div></div>
    {(onColor || onCheck) && <div className="workspace-quick-tools" aria-label="常用接線工具">{onColor && <div className="workspace-color-tools"><span>線色</span>{(['red', 'white', 'black', 'green'] as const).map((item) => <button key={item} type="button" className={color === item ? 'selected' : ''} aria-label={`工作台${({ red: '紅', white: '白', black: '黑', green: '綠' } as const)[item]}色線`} aria-pressed={color === item} title={`${({ red: '紅', white: '白', black: '黑', green: '綠' } as const)[item]}色線`} onClick={() => onColor(item)}><i style={{ background: item }} /></button>)}</div>}{onCheck && <button type="button" className="primary workspace-check" onClick={onCheck}>檢查接線</button>}</div>}
    <div className="layout-reference"><p className="workspace-help">箱內器材與箱外操作區已分開。點第一個器材端子，再點第二個端子即可接線；也可從端子中心拖到另一個端子。下方可單獨追蹤每條線。{isMotorCabinet && ' 配電箱與管路為教學示意，實物仍須依官方圖與現場器材核對。'}</p>{onApplyLayout && <button type="button" onClick={onApplyLayout}>重排箱內器材</button>}</div>
    <div className="connection-status" role="status">{start ? `已選起點：${terminalName(start)}。請點第二個器材端子完成接線。` : '選第一個器材端子開始接線。'}</div>
    <div className="wire-view-controls"><strong>{focusedWire ? `${terminalName(focusedWire.from)} → ${terminalName(focusedWire.to)}` : '尚未接線'}</strong><button type="button" onClick={() => setShowAllWires((value) => !value)}>{showAllWires ? '只看選取的線' : '顯示全部電線'}</button></div>
    {answerVisible && <div className="reference-view-controls"><button type="button" disabled={referenceNetIndex === 0} onClick={() => setReferenceNetIndex((index) => index - 1)}>上一組參考節點</button><strong>參考第 {referenceNetIndex + 1} / {question.referenceNets.length} 組：{question.referenceNets[referenceNetIndex].map(terminalName).join('、')}</strong><button type="button" disabled={referenceNetIndex === question.referenceNets.length - 1} onClick={() => setReferenceNetIndex((index) => index + 1)}>下一組參考節點</button></div>}
    <div className="workspace-scroll" ref={scrollRef}><div className="workspace-stage-frame" style={{ width: 1380 * zoom, height: stageHeight * zoom }}><div className={`workspace-stage ${isLargeQuestion ? 'q4-stage' : ''} ${isMotorCabinet ? 'motor-cabinet-stage' : ''}`} aria-label="元件放置區" style={{ transform: `scale(${zoom})`, transformOrigin: 'top left', height: stageHeight }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault();
      const id = event.dataTransfer.getData('text/plain');
      if (!question.parts.some((part) => part.id === id)) return;
      const box = event.currentTarget.getBoundingClientRect();
      movePartWithinStage(id, (event.clientX - box.left) / zoom, (event.clientY - box.top) / zoom);
    }}>
      <div className="cabinet-zone" aria-label="箱內配線盤"><strong>箱內配線盤</strong></div>
      <div className="external-zone" aria-label="箱外操作與負載"><strong>箱外操作與負載</strong></div>
      {isMotorCabinet && <CabinetScene />}
      {isMotorCabinet && <svg className="conduit-layer" viewBox="0 0 1380 1120" aria-label="配電箱下方 PVC 管與金屬管" role="img">
        <defs><linearGradient id="pvc-conduit" x2="1" y2="0"><stop stopColor="#d9e6e9"/><stop offset=".45" stopColor="#f5faf8"/><stop offset="1" stopColor="#a7bdc5"/></linearGradient><linearGradient id="metal-conduit" x2="1" y2="0"><stop stopColor="#627783"/><stop offset=".45" stopColor="#a3b4bb"/><stop offset="1" stopColor="#465b68"/></linearGradient></defs>
        <g className="conduit-underlay"><path d="M 210 748 V 990 H 305"/><path d="M 1150 748 V 955"/><path d="M 810 748 V 840 Q 810 858 830 858 H 1040 Q 1060 858 1060 878 V 990"/><path d="M 810 840 V 895 H 843"/><path d="M 1235 748 V 835 Q 1235 852 1252 852 H 1290 V 990"/></g>
        <g className="conduit-pvc"><path d="M 210 748 V 990 H 305"/><path d="M 1150 748 V 955"/></g>
        <g className="conduit-metal"><path d="M 810 748 V 840 Q 810 858 830 858 H 1040 Q 1060 858 1060 878 V 990"/><path d="M 810 840 V 895 H 843"/><path d="M 1235 748 V 835 Q 1235 852 1252 852 H 1290 V 990"/></g>
        <g className="conduit-clamps">{[[210,800],[210,922],[1150,805],[1150,922],[810,794],[936,858],[1060,929],[1235,801],[1290,910]].map(([x,y]) => <g key={`${x}-${y}`}><rect x={x-11} y={y-6} width="22" height="12" rx="2"/><circle cx={x-7} cy={y} r="2"/><circle cx={x+7} cy={y} r="2"/></g>)}</g>
        <g className="conduit-couplers">{[[210,764],[210,977],[810,767],[810,882],[1060,977],[1150,767],[1150,947],[1235,767],[1290,977]].map(([x,y]) => <g key={`${x}-${y}`}><rect x={x-17} y={y-9} width="34" height="18" rx="3"/><path d={`M ${x-10} ${y-7} V ${y+7} M ${x+10} ${y-7} V ${y+7}`}/></g>)}</g>
        <g className="conduit-boxes"><rect x="172" y="980" width="75" height="52" rx="4"/><rect x="1021" y="980" width="78" height="58" rx="5"/><rect x="1251" y="980" width="78" height="58" rx="5"/>{[[190,1004],[210,1004],[230,1004],[1040,1005],[1078,1005],[1270,1005],[1308,1005]].map(([x,y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="6"/>)}</g>
        <text x="229" y="1074">PVC 管</text><text x="865" y="1074">金屬管</text><text x="1165" y="1074">PVC 管</text>
      </svg>}
      <svg className="wireway-layer" viewBox={`0 0 1380 ${stageHeight}`} aria-label="配線線槽" role="img">
        {isMotorCabinet && <defs><pattern id="slot-horizontal" width="12" height="32" patternUnits="userSpaceOnUse"><rect width="12" height="32" fill="#59676b"/><rect x="4" y="4" width="5" height="24" rx="1" fill="#26343a"/></pattern><pattern id="slot-vertical" width="28" height="12" patternUnits="userSpaceOnUse"><rect width="28" height="12" fill="#59676b"/><rect x="4" y="4" width="20" height="5" rx="1" fill="#26343a"/></pattern></defs>}
        {horizontalWirewayCenters.map((center) => <rect data-fixed-wireway="horizontal" key={`h-${center}`} x="12" y={center - 16} width="1356" height="32" rx="3" fill={isMotorCabinet ? 'url(#slot-horizontal)' : undefined} />)}
        {verticalWirewayCenters.map((center) => <rect data-fixed-wireway="vertical" key={`v-${center}`} x={center - 14} y="24" width="28" height={isMotorCabinet ? 706 : stageHeight - 53} rx="3" fill={isMotorCabinet ? 'url(#slot-vertical)' : undefined} />)}
      </svg>
      <svg className="wire-layer" viewBox={`0 0 1380 ${stageHeight}`} aria-label="電線">
        {answerVisible && <g aria-label="參考接線圖層" className="reference-wires">{question.referenceNets[referenceNetIndex].slice(1).map((id) => {
          const path = pathBetween(question.referenceNets[referenceNetIndex][0], id, referenceNetIndex);
          return path ? <path key={`${referenceNetIndex}-${id}`} d={path} fill="none" stroke="#61d8ed" strokeWidth="2" strokeDasharray="5 5" /> : null;
        })}</g>}
        {wires.map((wire, index) => {
          const path = pathBetween(wire.from, wire.to, index);
          if (!path || (!showAllWires && wire.id !== focusedWire?.id)) return null;
          return <g key={wire.id} role="button" tabIndex={0} opacity={wire.id === focusedWire?.id ? 1 : 0.6} aria-label={`選取 ${terminalName(wire.from)} 至 ${terminalName(wire.to)} 的線`} onClick={() => setSelectedWire(wire.id)} onKeyDown={(event) => { if (event.key === 'Enter') setSelectedWire(wire.id); if (event.key === 'Delete') onRemoveWire(wire.id); }}>
            <path d={path} fill="none" stroke="transparent" strokeWidth="16" />
            <path d={path} fill="none" stroke={wire.color} strokeWidth={focusedWire?.id === wire.id ? 5 : 3} className="visible-wire" />
          </g>;
        })}
      </svg>
      {question.parts.map((part) => <div key={part.id} className={`circuit-part ${part.kind}`} style={{ left: part.x, top: part.y, height: Math.max(84, 60 + Math.ceil(part.terminals.length / 2) * 24) }}>
        <DeviceGraphic part={part} />
        <div className="part-title" draggable onDragEnd={(event) => {
          const box = event.currentTarget.closest('.workspace-stage')?.getBoundingClientRect();
          if (box && event.clientX && event.clientY) movePartWithinStage(part.id, (event.clientX - box.left) / zoom, (event.clientY - box.top) / zoom);
        }}>{part.name}</div>
        {part.terminals.map((pin) => <button key={pin.id} type="button" className={`terminal ${start === pin.id ? 'active' : ''} ${focusedWire && [focusedWire.from, focusedWire.to].includes(pin.id) ? 'focused-terminal' : ''}`} style={{ left: pin.x - 13, top: pin.y - 13 }} aria-label={pin.id} title={pin.id}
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
    {selectedWire && <button className="delete-wire" onClick={() => { onRemoveWire(selectedWire); setSelectedWire(null); }}>刪除選取的電線</button>}
    <div className="wire-list" aria-label="已接電線">{wires.map((wire, index) => <div className={`wire-list-row ${focusedWire?.id === wire.id ? 'active' : ''}`} key={wire.id}><button type="button" className="wire-focus" onClick={() => setSelectedWire(wire.id)} aria-label={`查看第 ${index + 1} 條線：${terminalName(wire.from)}至${terminalName(wire.to)}`}><i style={{ background: wire.color }} />{index + 1}. {terminalName(wire.from)} → {terminalName(wire.to)}</button><button type="button" className="wire-remove" onClick={() => onRemoveWire(wire.id)} aria-label={`刪除 ${wire.from} 至 ${wire.to} 的線`}>刪除</button></div>)}</div>
  </section>;
}
