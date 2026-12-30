import type { Diagnostic, WiringSegment, WireColor } from '../practical/types';
import { requiredProximityChecks, type ProximityAction, type ProximityState } from '../practical/q6/simulate';

interface Props {
  diagnostics: Diagnostic[]; checked: boolean; segmentChecked: boolean; hintLevel: number;
  state: ProximityState; color: WireColor; answerVisible: boolean;
  segment: WiringSegment; segmentNumber: number; segmentCount: number; segmentComplete: boolean;
  onColor: (color: WireColor) => void; onCheck: () => void; onCheckSegment: () => void;
  onNextSegment: () => void; onHint: () => void; onShowAnswer: () => void;
  onReset: () => void; onClear: () => void; onLoadReference: () => void;
  onAction: (action: ProximityAction) => void;
}

const colors: { id: WireColor; name: string }[] = [
  { id: 'red', name: '紅' }, { id: 'white', name: '白' },
  { id: 'black', name: '黑' }, { id: 'green', name: '綠' },
];

export function ProximityTaskPanel(props: Props) {
  const issue = props.diagnostics[0];
  const ready = props.checked && props.diagnostics.length === 0;
  const state = props.state;
  return <aside className="task-panel alternating-panel" aria-label="第六題近接開關任務面板">
    <h2>練習步驟</h2>
    <ol><li>接妥馬達主電路、近接開關與交替控制</li><li>接妥照明、插座及保護接地</li><li>檢查接線後測試啟停與過載警報</li></ol>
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
    <h3>虛擬近接開關測試</h3>
    <p>COS：{state.cosOn ? 'ON' : 'OFF'}　馬達：{state.motorRunning ? '運轉' : '停止'}　積熱電驛：{state.overload ? '跳脫' : '正常'}</p>
    <p>停止綠燈：{state.indicators.green ? '亮' : '滅'}　運轉紅燈：{state.indicators.red ? '亮' : '滅'}　蜂鳴器：{state.indicators.buzzer ? '鳴叫' : '靜音'}</p>
    <div className="motor-actions">
      <button disabled={!ready} onClick={() => props.onAction('cos-toggle')}>COS 切換至 {state.cosOn ? 'OFF' : 'ON'}</button>
      <button disabled={!ready || !state.cosOn || state.overload} onClick={() => props.onAction('pc-pulse')}>觸發近接開關 PC</button>
      <button disabled={!ready || !state.motorRunning} onClick={() => props.onAction('trip')}>模擬積熱電驛跳脫</button>
      <button disabled={!ready || !state.overload} onClick={() => props.onAction('reset-overload')}>積熱電驛復歸</button>
    </div>
    <p className="safety-note">COS 關閉會立即停機；過載跳脫後須排除原因、復歸，再由近接開關啟動。</p>
    <h3>分電盤測試</h3>
    <p>分電盤：{state.panel.powered ? '通電' : '斷電'}　照明：{state.panel.lightOn ? '亮' : '滅'}　兩只開關指示燈：{state.panel.pilotOn ? '亮' : '滅'}　專用插座：{state.panel.socketOn ? '有電' : '無電'}</p>
    <div className="motor-actions">
      <button disabled={!ready} onClick={() => props.onAction('panel-power')}>{state.panel.powered ? '分電盤斷電' : '分電盤通電'}</button>
      <button disabled={!ready || !state.panel.powered} onClick={() => props.onAction('switch-a')}>三路開關 1</button>
      <button disabled={!ready || !state.panel.powered} onClick={() => props.onAction('switch-b')}>三路開關 2</button>
      <button disabled={!ready || !state.panel.powered} onClick={() => props.onAction('check-socket')}>測試專用插座</button>
    </div>
    <p>測試項目：{requiredProximityChecks.filter((check) => state.tested.includes(check)).length}/{requiredProximityChecks.length}</p>
    {ready && !state.tested.includes('pc-repeat') && <p className="segment-description">保持 COS 在 ON，連續觸發 PC，確認馬達依序啟動、停止、再啟動。</p>}
    <button className="restart" onClick={props.onReset}>重新開始練習</button>
  </aside>;
}
