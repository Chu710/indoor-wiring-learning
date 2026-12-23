export const motorPipe = 203;
export const alarmColumns = [43, motorPipe, 363, 523, 683, 733, 893, 1053, 1213, 1373];
export const alarmRows = [257, 672, 837];

export function AlarmScene() {
  return <svg style={{position:'absolute', inset:0, pointerEvents:'none'}} width="1380" height="1160" aria-label="故障警報控制箱與門板背面">
    <defs>
      <linearGradient id="enamel" x2="1" y2=".35">
        <stop stopColor="#bbb7a8"/><stop offset=".12" stopColor="#f2efe3"/><stop offset=".78" stopColor="#ddd9cb"/><stop offset="1" stopColor="#c6c2b6"/>
      </linearGradient>
      <linearGradient id="steel" x2="0" y2="1">
        <stop stopColor="#676e70"/><stop offset=".18" stopColor="#fafafa"/><stop offset=".35" stopColor="#a3aaab"/><stop offset=".85" stopColor="#cbd0d0"/><stop offset="1" stopColor="#616c71"/>
      </linearGradient>
      <pattern id="rail" width="40" height="32" patternUnits="userSpaceOnUse">
        <rect width="40" height="32" fill="url(#steel)"/><rect x="10" y="12" width="20" height="7" rx="3" fill="#666b68"/>
      </pattern>
    </defs>
    {[8,708].map((x,i)=><g key={x} transform={`translate(${x} 12)`}>
      <rect width={i ? 670 : 684} height="858" rx="6" fill="url(#enamel)" stroke="#948e80" strokeWidth="5"/>
      <rect x="15" y="15" width={i ? 640 : 654} height="828" fill="none" stroke="#fffcef" strokeWidth="5"/>
      <text x="46" y="53" fill="#273a42" fontSize="21" fontWeight="bold">{i ? '門板背面　／　指示與操作' : '控制箱　／　電動機故障警報'}</text>
      {(i ? [160,480] : [160,384,544,736]).map(y=><rect key={y} x="40" y={y} width={i ? 600 : 610} height="32" fill="url(#rail)"/>)}
      {[90,745].map(y=><rect key={y} x={i ? -12 : 680} y={y} width="14" height="66" fill="url(#steel)"/>)}
    </g>)}
    <path d="M56 97 H523 V672 M733 112 V672 M733 348 H1348" stroke="#8a8c87" strokeWidth="30" fill="none"/>
    {alarmRows.map(y=><g key={y}>
      <path d={`M43 ${y} H1373`} stroke="#858b8b" strokeWidth="28"/>
      <path d={`M43 ${y-12} H1373`} stroke="#cbd0cc" strokeWidth="3"/>
    </g>)}
    {alarmColumns.map(x=><path key={x} d={`M${x} 110 V837`} stroke="#666d6b" strokeWidth="14" opacity=".32"/>)}
    <path d={`M${motorPipe} 852 V1060`} stroke="#303b41" strokeWidth="34"/>
    {[867,946,1003].map(y=><rect key={y} x={motorPipe-25} y={y} width="50" height="16" rx="3" fill="url(#steel)"/>)}
    <path d="M560 868 V938 Q560 966 590 966 H714 M826 966 H952" fill="none" stroke="#e4ae34" strokeWidth="18"/>
    <path d="M952 966 H1195 Q1240 966 1240 1010 V1060 M952 966 V1040 Q952 1090 902 1090 H765" fill="none" stroke="#9ba6aa" strokeWidth="16"/>
    <rect x="670" y="905" width="176" height="122" fill="url(#enamel)" stroke="#908778" strokeWidth="5"/>
    {[0,1,2,3,4,5].map(i=><g key={i} transform={`translate(${689+i*23} 925)`}>
      <rect width="22" height="79" rx="3" fill="#22292c" stroke="#515657"/>
      <circle cx="11" cy="9" r="5" fill="#c3bb9d"/><circle cx="11" cy="70" r="5" fill="#c3bb9d"/>
      <rect x="3" y="26" width="16" height="23" fill={i===4?'#278672':'url(#steel)'}/>
    </g>)}
    {[[952,966],[1240,1070],[765,1090]].map(([x,y])=><g key={x} transform={`translate(${x} ${y})`}>
      <rect x="-32" y="-38" width="64" height="76" rx="7" fill="url(#enamel)" stroke="#727b7b" strokeWidth="4"/>
      <circle r="22" fill="#f4efdf"/><path d="M-8 -9v13 M8 -9v13 M-3 12h6" stroke="#444" strokeWidth="4"/>
    </g>)}
    <g fill="#f4eadb" fontSize="18"><text x="310" y="1100">馬達出線管</text><text x="905" y="1140">分路箱與插座示意（不需接線）</text></g>
  </svg>;
}
