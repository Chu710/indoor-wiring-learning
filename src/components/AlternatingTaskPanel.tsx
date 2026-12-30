import { useEffect, useRef, useState } from 'react';
import type { Diagnostic, WiringSegment, WireColor } from '../practical/types';
import type { AlternatingAction, AlternatingState } from '../practical/q4/simulate';

interface Props {
  diagnostics: Diagnostic[];
  checked: boolean;
  segmentChecked: boolean;
  hintLevel: number;
  state: AlternatingState;
  color: WireColor;
  answerVisible: boolean;
  segment: WiringSegment;
  segmentNumber: number;
  segmentCount: number;
  segmentComplete: boolean;
  onColor: (color: WireColor) => void;
  onCheck: () => void;
  onCheckSegment: () => void;
  onNextSegment: () => void;
  onHint: () => void;
  onShowAnswer: () => void;
  onReset: () => void;
  onClear: () => void;
  onLoadReference: () => void;
  onAction: (action: AlternatingAction) => void;
}

const colors: { id: WireColor; name: string }[] = [
  { id: 'red', name: '紅' }, { id: 'white', name: '白' },
  { id: 'black', name: '黑' }, { id: 'green', name: '綠' },
];

export function AlternatingTaskPanel(props: Props) {
  const issue = props.diagnostics[0];
  const ready = props.checked && props.diagnostics.length === 0;
  const [delaySeconds, setDelaySeconds] = useState(5);
  const [remainingSeconds, setRemainingSeconds] = useState(5);
  const actionRef = useRef(props.onAction);
  actionRef.current = props.onAction;
  useEffect(() => {
    setRemainingSeconds(delaySeconds);
    if (!ready || !props.state.running || props.state.buzzer) return;
    let remaining = delaySeconds;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      remaining -= 1;
      setRemainingSeconds(remaining);
      if (remaining === 0) {
        window.clearInterval(timer);
        actionRef.current('tick');
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [ready, props.state.running, props.state.buzzer, delaySeconds]);
  const tested = ['start', 'alternate-to-M2', 'alternate-to-M1', 'stop', 'trip1', 'trip2', 'reset1', 'reset2', 'panel-power', 'switch-a', 'switch-b', 'check-socket']
    .filter((check) => props.state.tested.includes(check as never)).length;
  return <aside className="task-panel alternating-panel" aria-label="第四題自動交替任務面板">
    <h2>練習步驟</h2>
    <ol><li>完成馬達主電路及控制迴路</li><li>完成分電盤照明、插座與接地</li><li>檢查接線後測試交替、停止及兩只積熱電驛</li></ol>
    <h3>分段練習｜第 {props.segmentNumber} / {props.segmentCount} 段</h3>
    <p className="segment-description">{props.segment.title}<br />{props.segment.description}</p>
    <div className="actions"><button className="primary" onClick={props.onCheckSegment}>檢查本段接線</button>{props.segmentComplete && props.segmentNumber < props.segmentCount && <button onClick={props.onNextSegment}>進入下一段</button>}</div>
    <h3>電線顏色</h3>
    <div className="color-picker">{colors.map((item) => <button key={item.id} className={props.color === item.id ? 'chosen' : ''} onClick={() => props.onColor(item.id)} aria-label={`${item.name}色線`} aria-pressed={props.color === item.id}><i style={{ background: item.id }} />{item.name}</button>)}</div>
    <p className="segment-description">綠線只接保護接地；其他線色用於區分支路。</p>
    <div className="actions"><button className="primary" onClick={props.onCheck}>檢查教學接線</button><button onClick={props.onClear}>清除全部電線</button><button onClick={props.onLoadReference}>載入教學參考接線（測試用）</button></div>
    {(props.checked || props.segmentChecked) && <div className={`check-result ${issue?.kind ?? 'success'}`} role="status">
      {issue ? <><strong>{issue.kind === 'danger' ? '危險接線' : '接線待修正'}</strong><p>{issue.message}</p>{props.hintLevel >= 1 && <p>位置：{issue.area}</p>}</> : props.checked ? <><strong>與內建教學接線一致</strong><p>可進行虛擬操作測試；實體端子仍須依現場器材核對。</p></> : <><strong>本段接線完成</strong><p>可進入下一段。</p></>}
      {issue && <><button onClick={props.onHint}>顯示提示</button>{props.hintLevel >= 2 && <p>{issue.guidance}</p>}{props.hintLevel >= 3 && <p>相關端子：{issue.terminals.join('、')}</p>}<button onClick={props.onShowAnswer}>逐組查看參考接線</button></>}
    </div>}
    {props.answerVisible && <p className="answer-note">工作區一次顯示一組參考節點；請對照官方圖面與現場器材。</p>}
    <h3>虛擬通電測試</h3>
    <label>交替間隔（模擬秒數） <select value={delaySeconds} onChange={(event) => setDelaySeconds(Number(event.target.value))}><option value={5}>5 秒</option><option value={10}>10 秒</option><option value={30}>30 秒</option></select></label>
    <p>自動切換倒數：{ready && props.state.running ? `${remainingSeconds} 秒` : '未運轉'}；「經過一段時間」可立即模擬計時到時。</p>
    <p className={`motor-status ${props.state.buzzer ? 'danger' : ''}`}>馬達：{props.state.running ?? '全部停止'}</p>
    <p>MC1：{props.state.running === 'M1' ? '吸合' : '釋放'}　MC2：{props.state.running === 'M2' ? '吸合' : '釋放'}</p>
    <p>G：{props.state.lamps.green ? '亮' : '滅'}　R：{props.state.lamps.red ? '亮' : '滅'}　BZ：{props.state.buzzer ? '鳴響' : '靜音'}</p>
    <div className="motor-actions">
      <button disabled={!ready || !!props.state.running || props.state.buzzer} onClick={() => props.onAction('start')}>PB1 啟動</button>
      <button disabled={!ready || !props.state.running} onClick={() => props.onAction('tick')}>經過一段時間</button>
      <button disabled={!ready || !props.state.running} onClick={() => props.onAction('stop')}>PB2 停止</button>
      <button disabled={!ready || props.state.running !== 'M1'} onClick={() => props.onAction('trip1')}>M1 過載</button>
      <button disabled={!ready || props.state.running !== 'M2'} onClick={() => props.onAction('trip2')}>M2 過載</button>
      <button disabled={!ready || !props.state.overload1} onClick={() => props.onAction('reset1')}>TH-RY1 復歸</button>
      <button disabled={!ready || !props.state.overload2} onClick={() => props.onAction('reset2')}>TH-RY2 復歸</button>
    </div>
    <p className="safety-note">請分別在 M1、M2 運轉時測試該馬達過載。任一積熱電驛跳脫時兩部馬達均停止並警報。復歸後須再次按 PB1。</p>
    <h3>分電盤測試</h3>
    <p className="segment-description">兩只三路開關的 PH／PL 為教學用指示燈端子，須接在照明電源與燈具受控線之間；接線檢查會檢查這四個端子。</p>
    <p>分電盤：{props.state.panel.powered ? '通電' : '斷電'}　照明：{props.state.panel.lightOn ? '亮' : '滅'}　兩只開關指示燈：{props.state.panel.pilotOn ? '亮' : '滅'}　專用插座：{props.state.panel.socketOn ? '有電' : '無電'}</p>
    <div className="motor-actions">
      <button disabled={!ready} onClick={() => props.onAction('panel-power')}>{props.state.panel.powered ? '分電盤斷電' : '分電盤通電'}</button>
      <button disabled={!ready || !props.state.panel.powered} onClick={() => props.onAction('switch-a')}>三路開關 1</button>
      <button disabled={!ready || !props.state.panel.powered} onClick={() => props.onAction('switch-b')}>三路開關 2</button>
      <button disabled={!ready || !props.state.panel.powered} onClick={() => props.onAction('check-socket')}>測試專用插座</button>
    </div>
    <p>測試項目：{tested}/12</p>
    <button className="restart" onClick={props.onReset}>重新開始練習</button>
  </aside>;
}
