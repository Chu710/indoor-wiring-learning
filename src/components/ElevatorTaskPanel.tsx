import { useEffect, useRef, useState } from 'react';
import type { Diagnostic, WiringSegment, WireColor } from '../practical/types';
import { requiredElevatorChecks, type ElevatorAction, type ElevatorState } from '../practical/q5/simulate';

interface Props {
  diagnostics: Diagnostic[]; checked: boolean; segmentChecked: boolean; hintLevel: number;
  state: ElevatorState; color: WireColor; answerVisible: boolean;
  segment: WiringSegment; segmentNumber: number; segmentCount: number; segmentComplete: boolean;
  onColor: (color: WireColor) => void; onCheck: () => void; onCheckSegment: () => void;
  onNextSegment: () => void; onHint: () => void; onShowAnswer: () => void;
  onReset: () => void; onClear: () => void; onLoadReference: () => void;
  onAction: (action: ElevatorAction) => void;
}

const colors: { id: WireColor; name: string }[] = [
  { id: 'red', name: '紅' }, { id: 'white', name: '白' },
  { id: 'black', name: '黑' }, { id: 'green', name: '綠' },
];

export function ElevatorTaskPanel(props: Props) {
  const issue = props.diagnostics[0];
  const ready = props.checked && props.diagnostics.length === 0;
  const [travelSeconds, setTravelSeconds] = useState(5);
  const [remaining, setRemaining] = useState(5);
  const actionRef = useRef(props.onAction);
  actionRef.current = props.onAction;
  useEffect(() => {
    setRemaining(travelSeconds);
    if (!ready || !props.state.moving) return;
    let seconds = travelSeconds;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      seconds -= 1;
      setRemaining(seconds);
      if (seconds === 0) {
        window.clearInterval(timer);
        actionRef.current(props.state.moving === 'up' ? 'arrive2' : 'arrive1');
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [ready, props.state.moving, travelSeconds]);

  return <aside className="task-panel alternating-panel" aria-label="第五題昇降機任務面板">
    <h2>練習步驟</h2>
    <ol><li>接妥主電路、啟動與限位控制</li><li>接妥照明、插座及保護接地</li><li>檢查接線後測試升降、故障與復歸</li></ol>
    <h3>分段練習｜第 {props.segmentNumber} / {props.segmentCount} 段</h3>
    <p className="segment-description">{props.segment.title}<br />{props.segment.description}</p>
    <div className="actions"><button className="primary" onClick={props.onCheckSegment}>檢查本段接線</button>{props.segmentComplete && props.segmentNumber < props.segmentCount && <button onClick={props.onNextSegment}>進入下一段</button>}</div>
    <h3>電線顏色</h3>
    <div className="color-picker">{colors.map((item) => <button key={item.id} className={props.color === item.id ? 'chosen' : ''} onClick={() => props.onColor(item.id)} aria-label={`${item.name}色線`} aria-pressed={props.color === item.id}><i style={{ background: item.id }} />{item.name}</button>)}</div>
    <p className="segment-description">綠線只接保護接地；其他線色用於區分支路。</p>
    <div className="actions"><button className="primary" onClick={props.onCheck}>檢查教學接線</button><button onClick={props.onClear}>清除全部電線</button><button onClick={props.onLoadReference}>載入教學參考接線（測試用）</button></div>
    {(props.checked || props.segmentChecked) && <div className={`check-result ${issue?.kind ?? 'success'}`} role="status">
      {issue ? <><strong>{issue.kind === 'danger' ? '危險接線' : '接線待修正'}</strong><p>{issue.message}</p>{props.hintLevel >= 1 && <p>位置：{issue.area}</p>}</> : props.checked ? <><strong>與內建教學接線一致</strong><p>可進行虛擬操作測試；實際端子須依現場器材核對。</p></> : <><strong>本段接線完成</strong><p>可進入下一段。</p></>}
      {issue && <><button onClick={props.onHint}>顯示提示</button>{props.hintLevel >= 2 && <p>{issue.guidance}</p>}{props.hintLevel >= 3 && <p>相關端子：{issue.terminals.join('、')}</p>}<button onClick={props.onShowAnswer}>逐組查看參考接線</button></>}
    </div>}
    {props.answerVisible && <p className="answer-note">一次顯示一組參考節點，請對照官方圖面與現場器材。</p>}
    <h3>虛擬升降測試</h3>
    <p>樓層：{props.state.floor} 樓　馬達：{props.state.moving === 'up' ? '上升' : props.state.moving === 'down' ? '下降' : '停止'}</p>
    <p>控制電源：{props.state.powered ? '通電' : '斷電'}　PB3：{props.state.armed ? '已啟動' : '待按下'}　EMS：{props.state.emergency ? '按下' : '釋放'}　積熱：{props.state.overload ? '跳脫' : '正常'}</p>
    <p>上升燈：{props.state.indicators.up ? '亮' : '滅'}　下降燈：{props.state.indicators.down ? '亮' : '滅'}</p>
    <label>樓層移動模擬時間 <select value={travelSeconds} onChange={(event) => setTravelSeconds(Number(event.target.value))}><option value={5}>5 秒</option><option value={10}>10 秒</option><option value={30}>30 秒</option></select></label>
    <p>抵達限位倒數：{ready && props.state.moving ? `${remaining} 秒` : '未運轉'}</p>
    <div className="motor-actions">
      <button disabled={!ready || !props.state.powered || props.state.emergency || props.state.overload} onClick={() => props.onAction('pb3')}>PB3 啟動／復歸</button>
      <button disabled={!ready || !props.state.armed || props.state.floor !== 1 || !!props.state.moving} onClick={() => props.onAction('pb1')}>PB1 上升</button>
      <button disabled={!ready || !props.state.armed || props.state.floor !== 2 || !!props.state.moving} onClick={() => props.onAction('pb2')}>PB2 下降</button>
      <button disabled={!ready || props.state.moving !== 'up'} onClick={() => props.onAction('arrive2')}>觸發二樓限位 LS2</button>
      <button disabled={!ready || props.state.moving !== 'down'} onClick={() => props.onAction('arrive1')}>觸發一樓限位 LS1</button>
      <button disabled={!ready || props.state.emergency} onClick={() => props.onAction('ems')}>按下緊急停止 EMS</button>
      <button disabled={!ready || !props.state.emergency} onClick={() => props.onAction('clear-ems')}>釋放 EMS</button>
      <button disabled={!ready || !props.state.powered || props.state.overload} onClick={() => props.onAction('trip')}>模擬過載</button>
      <button disabled={!ready || !props.state.overload} onClick={() => props.onAction('reset-overload')}>積熱電驛復歸</button>
      <button disabled={!ready} onClick={() => props.onAction('power-toggle')}>{props.state.powered ? '模擬斷電' : '恢復控制電源'}</button>
    </div>
    <p className="safety-note">斷電、過載或緊急停止後，排除原因並按 PB3，才會續行未完成的升降。</p>
    <h3>分電盤測試</h3>
    <p>分電盤：{props.state.panel.powered ? '通電' : '斷電'}　照明：{props.state.panel.lightOn ? '亮' : '滅'}　兩只開關指示燈：{props.state.panel.pilotOn ? '亮' : '滅'}　專用插座：{props.state.panel.socketOn ? '有電' : '無電'}</p>
    <div className="motor-actions">
      <button disabled={!ready} onClick={() => props.onAction('panel-power')}>{props.state.panel.powered ? '分電盤斷電' : '分電盤通電'}</button>
      <button disabled={!ready || !props.state.panel.powered} onClick={() => props.onAction('switch-a')}>三路開關 1</button>
      <button disabled={!ready || !props.state.panel.powered} onClick={() => props.onAction('switch-b')}>三路開關 2</button>
      <button disabled={!ready || !props.state.panel.powered} onClick={() => props.onAction('check-socket')}>測試專用插座</button>
    </div>
    <p>測試項目：{requiredElevatorChecks.filter((check) => props.state.tested.includes(check)).length}/{requiredElevatorChecks.length}</p>
    <button className="restart" onClick={props.onReset}>重新開始練習</button>
  </aside>;
}
