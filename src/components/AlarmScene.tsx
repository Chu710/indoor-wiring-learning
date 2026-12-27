// The auxiliary distribution box and sockets are illustrative only.
export function AlarmScene() {
  return <svg className="conduit-layer" viewBox="0 0 1380 1250" aria-label="故障警報分路箱與插座示意">
    <defs>
      <linearGradient id="enamel" x2="1" y2=".35">
        <stop stopColor="#bbb7a8"/><stop offset=".12" stopColor="#f2efe3"/><stop offset=".78" stopColor="#ddd9cb"/><stop offset="1" stopColor="#c6c2b6"/>
      </linearGradient>
    </defs>
    <g transform="translate(0 45)">
    <path d="M560 868 V938 Q560 966 590 966 H714 M826 966 H952" fill="none" stroke="#e4ae34" strokeWidth="18"/>
    <path d="M952 966 H1195 Q1240 966 1240 1010 V1060 M952 966 V1040 Q952 1090 902 1090 H765" fill="none" stroke="#9ba6aa" strokeWidth="16"/>
    <rect x="670" y="905" width="176" height="122" fill="url(#enamel)" stroke="#908778" strokeWidth="5"/>
    {[0,1,2,3,4,5].map(i=><g key={i} transform={`translate(${689+i*23} 925)`}>
      <rect width="22" height="79" rx="3" fill="#22292c" stroke="#515657"/>
      <circle cx="11" cy="9" r="5" fill="#c3bb9d"/><circle cx="11" cy="70" r="5" fill="#c3bb9d"/>
      <rect x="3" y="26" width="16" height="23" fill={i===4?'#278672':'url(#rail-metal)'}/>
    </g>)}
    {[[952,966],[1240,1070],[765,1090]].map(([x,y])=><g key={x} transform={`translate(${x} ${y})`}>
      <rect x="-32" y="-38" width="64" height="76" rx="7" fill="url(#enamel)" stroke="#727b7b" strokeWidth="4"/>
      <circle r="22" fill="#f4efdf"/><path d="M-8 -9v13 M8 -9v13 M-3 12h6" stroke="#444" strokeWidth="4"/>
    </g>)}
    <g fill="#f4eadb" fontSize="18"><text x="905" y="1140">分路箱與插座示意（不需接線）</text></g>
    </g>
  </svg>;
}
