import type { Diagnostic, WiringSegment, WireColor } from '../practical/types';


export interface WiringTaskProps {
  diagnostics: Diagnostic[]; checked: boolean; segmentChecked: boolean; hintLevel: number;
  color: WireColor; answerVisible: boolean;
  segment: WiringSegment; segmentNumber: number; segmentCount: number; segmentComplete: boolean;
  onColor: (color: WireColor) => void; onCheck: () => void; onCheckSegment: () => void;
  onNextSegment: () => void; onHint: () => void; onShowAnswer: () => void;
  onReset: () => void; onClear: () => void; onLoadReference: () => void;
}

const colors: { id: WireColor; name: string }[] = [
  { id: 'red', name: '紅' }, { id: 'white', name: '白' },
  { id: 'black', name: '黑' }, { id: 'green', name: '綠' },
];

export function WiringTaskControls(props: WiringTaskProps) {
  const issue = props.diagnostics[0];
  return <>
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
  </>;
}
