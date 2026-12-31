import { useEffect, useRef } from 'react';
import { WiringTaskControls, type WiringTaskProps } from './WiringTaskControls';
import { requiredTransferChecks, transferOutputs, type TransferAction, type TransferState } from '../practical/q7/simulate';

interface Props extends WiringTaskProps {
  state: TransferState;
  onAction: (action: TransferAction) => void;
}

function nextStep(s: TransferState) {
  if (!s.nfb1 || !s.nfb2) return '先合上 NFB1 和 NFB2，觀察兩盞白燈。';
  if (!s.backupAvailable) return '恢復備用電源，確認 W2 亮起。';
  if (!s.normalAvailable && (!s.tested.includes('lost') || s.active === 'backup')) return '恢復常用電源，觀察備用接觸器釋放。';
  if (s.pending) return '觀察紅燈熄滅，等候倒數或按「模擬延時到時」。';
  if (!s.tested.includes('restored')) return '模擬常用停電，觀察 W1 和紅燈熄滅。';
  if (!s.tested.includes('returned')) return '恢復常用電源，等待 MC1 再次吸合。';
  if (!s.tested.includes('switch-a')) return '按三路開關 1，觀察白熾燈與指示燈。';
  if (!s.tested.includes('switch-b')) return '按三路開關 2，確認另一處也可切換照明。';
  if (!s.tested.includes('check-socket')) return '最後測試廚房專用插座。';
  return '切換與分路測試完成。';
}

export function TransferTaskPanel(props: Props) {
  const { state: s, onAction } = props;
  const ready = props.checked && !props.diagnostics.length;
  const output = transferOutputs(s);
  const tick = useRef(onAction);
  useEffect(() => { tick.current = onAction; }, [onAction]);
  useEffect(() => {
    if (!ready || !s.pending) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) tick.current('tick');
    }, 1000);
    return () => window.clearInterval(timer);
  }, [ready, s.pending]);

  const status = s.active === 'normal' ? '常用供電 · MC1 吸合' : s.active === 'backup' ? '備用供電 · MC2 吸合'
    : s.pending ? (s.pending === 'normal' ? 'TR1 常用' : 'TR2 備用') + '延時 ' + s.remaining + ' 秒' : '兩路均未供電';
  const branchReady = ready && !!s.active;
  return <aside className="task-panel alternating-panel" aria-label="第七題電源切換任務面板">
    <h2>練習步驟</h2>
    <ol><li>分別接妥常用與備用迴路</li><li>接妥分電盤、照明及接地</li><li>檢查後模擬停電與復電</li></ol>
    <p className="segment-description">灰色虛線已預接，不用重接。分電盤內部連通 A／T、B／TB、N／TN。</p>
    <WiringTaskControls {...props} />
    <h3>虛擬電源切換測試</h3>
    <div className="transfer-display">
      <div className="transfer-lamps">
        {([['常用 W1',output.w1],['負載 R',output.red],['備用 W2',output.w2]] as const).map(([name,on]) =>
          <span key={name} className={on ? 'lit' : ''}><i />{name}<br />{on ? '亮' : '熄'}</span>)}
      </div>
      <strong role="status">{ready ? status : '請先通過接線檢查'}</strong>
      <small>{s.active ? '互鎖中，另一路已釋放' : 'MC1、MC2 均釋放'}</small>
    </div>
    {ready && <p className="segment-description">{nextStep(s)}</p>}
    <div className="motor-actions">
      <button disabled={!ready} onClick={() => onAction('nfb1')}>{s.nfb1 ? '斷開' : '合上'} NFB1</button>
      <button disabled={!ready} onClick={() => onAction('nfb2')}>{s.nfb2 ? '斷開' : '合上'} NFB2</button>
      <button disabled={!ready} onClick={() => onAction('normal-outage')}>{s.normalAvailable ? '模擬常用停電' : '恢復常用電源'}</button>
      <button disabled={!ready} onClick={() => onAction('backup-outage')}>{s.backupAvailable ? '模擬備用停電' : '恢復備用電源'}</button>
      <button className="transfer-advance" disabled={!ready || !s.pending} onClick={() => onAction('finish-delay')}>模擬延時到時</button>
    </div>
    <h3>屋內分路測試</h3>
    {(!s.tested.includes('returned') || s.active !== 'normal') && <p className="segment-description">有電時可試操作。完成停復電切換後，在常用供電下測試兩只開關與插座才計入成績。</p>}
    <p>白熾燈：{output.light ? '亮' : '熄'}　兩只指示燈：{output.pilots ? '亮' : '熄'}<br />專用插座：{output.socket ? '有電' : '無電'}</p>
    <div className="motor-actions">
      <button disabled={!branchReady} onClick={() => onAction('switch-a')}>三路開關 1</button>
      <button disabled={!branchReady} onClick={() => onAction('switch-b')}>三路開關 2</button>
      <button className="transfer-advance" disabled={!branchReady} onClick={() => onAction('check-socket')}>測試專用插座</button>
    </div>
    <p>測試項目：{s.tested.length}/{requiredTransferChecks.length}</p>
    <button className="restart" onClick={props.onReset}>重新開始練習</button>
  </aside>;
}
