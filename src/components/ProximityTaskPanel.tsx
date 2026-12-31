import { WiringTaskControls, type WiringTaskProps } from './WiringTaskControls';
import { requiredProximityChecks, type ProximityAction, type ProximityState } from '../practical/q6/simulate';

interface Props extends WiringTaskProps {
  state: ProximityState;
  onAction: (action: ProximityAction) => void;
}

export function ProximityTaskPanel(props: Props) {
  const ready = props.checked && props.diagnostics.length === 0;
  const state = props.state;
  return <aside className="task-panel alternating-panel" aria-label="第六題近接開關任務面板">
    <h2>練習步驟</h2>
    <ol><li>接妥馬達主電路、近接開關與交替控制</li><li>接妥照明、插座及保護接地</li><li>檢查接線後測試啟停與過載警報</li></ol>
    <WiringTaskControls {...props} />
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
