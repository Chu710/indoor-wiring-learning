import type { CabinetGeometry } from '../practical/cabinetLayout';

/** The same metalwork frames all six boards. All interactive parts live above this layer. */
export function CabinetScene({ layout }: { layout: CabinetGeometry }) {
  const { number, height, compact, bottom, pipes, rails } = layout;
  const glands = number === 2 ? [130,390,873,1180] : [...new Set([...pipes.values()].map(p => p.x))];
  if (number === 3) glands.push(560);
  const hinges = compact ? [122,220] : [170,440,710];
  return <svg className="cabinet-scene" viewBox={`0 0 1380 ${height}`} role="img" aria-label="左右雙開配電箱、固定線槽與箱外配管示意">
    <defs>
      <linearGradient id="frame-metal"><stop stopColor="#657075"/><stop offset=".48" stopColor="#c2c9c7"/><stop offset="1" stopColor="#59656b"/></linearGradient>
      <linearGradient id="panel-metal" x2="0" y2="1"><stop stopColor="#b2bab9"/><stop offset="1" stopColor="#8f9b9d"/></linearGradient>
      <linearGradient id="rail-metal" x2="0" y2="1"><stop stopColor="#e1e7e5"/><stop offset=".5" stopColor="#8c999c"/><stop offset="1" stopColor="#e5e9e4"/></linearGradient>
      <filter id="panel-shadow"><feDropShadow dx="5" dy="9" stdDeviation="6" floodOpacity=".55"/></filter>
    </defs>
    <g filter="url(#panel-shadow)">
      {[12,694].map((x,i) => <g key={x}>
        <rect x={x} y="12" width={i ? 674 : 677} height={bottom-12} rx="5" fill="url(#frame-metal)" stroke="#344349" strokeWidth="5"/>
        <rect x={x+17} y="29" width={i ? 639 : 644} height={bottom-48} fill="url(#panel-metal)" stroke="#dce2df" strokeWidth="3"/>
        {rails.map(y => <g key={y}>
          <rect x={x+35} y={y} width="605" height="18" fill="url(#rail-metal)" stroke="#6d7c80"/>
          {Array.from({length:16}, (_,k) => <rect key={k} x={x+45+37*k} y={y+7} width="17" height="4" rx="2" fill="#58656a" />)}
        </g>)}
        {[x+24,x+649].flatMap(sx => [38,bottom-26].map(y => <g key={sx+'-'+y}>
          <circle cx={sx} cy={y} r="6" fill="#d9e1dc" stroke="#54666e" strokeWidth="2"/>
          <path d={`M ${sx-3} ${y} h6`} stroke="#65757b" strokeWidth="2"/>
        </g>))}
      </g>)}
      <path d={`M 690 16 V ${bottom-4}`} stroke="#303d43" strokeWidth="9"/>
      {hinges.map(y => <g key={y}><rect x="678" y={y} width="24" height="62" rx="5" fill="url(#rail-metal)" stroke="#596971" strokeWidth="3"/><path d={`M 690 ${y+6} V ${y+56}`} stroke="#46575d" strokeWidth="3"/></g>)}
      <rect x="65" y="37" width="138" height="26" fill="#e6e9e3" stroke="#71838a"/>
      <text x="134" y="56" textAnchor="middle">{compact ? '電燈分路' : '電機控制箱'}</text>
      <rect x="760" y="37" width="154" height="26" fill="#e6e9e3" stroke="#71838a"/>
      <text x="837" y="56" textAnchor="middle">{compact ? '開關與照明' : '箱門操作面板'}</text>
      <rect x="1189" y="37" width="126" height="26" fill="#253840"/>
      <text x="1252" y="56" textAnchor="middle" style={{fill:'#f4f3e8'}}>{number ? 'B11・第 ' + number + ' 題' : 'B11'}</text>
      {glands.map(x => <g key={x}><rect x={x-23} y="896" width="46" height="21" rx="3" fill="#77888c" stroke="#d6dfdc" strokeWidth="3"/><ellipse cx={x} cy="916" rx="13" ry="5" fill="#3e5159"/></g>)}
    </g>
  </svg>;
}

export function LoadConduits({ layout }: {layout: CabinetGeometry}) {
  return <svg className="conduit-layer" viewBox="0 0 1380 1250" role="img" aria-label="配電箱下方 PVC 管與金屬管">
    <defs>
      <linearGradient id="metal-load"><stop stopColor="#3b4c54"/><stop offset=".4" stopColor="#9dafb8"/><stop offset="1" stopColor="#40535c"/></linearGradient>
      <linearGradient id="pvc-load"><stop stopColor="#95abab"/><stop offset=".45" stopColor="#f7faf8"/><stop offset="1" stopColor="#a4b4be"/></linearGradient>
    </defs>
    {[...layout.pipes.values()].map(({id,x,top,metal}) => <g key={id} data-outlet={id} transform={`translate(${x} 0)`}>
      <rect x="-22" y="913" width="44" height={top-890} rx="4" fill={metal?'url(#metal-load)':'url(#pvc-load)'} stroke="#31424a" strokeWidth="3"/>
      {[918,top-6].map(y => <g key={y} className="conduit-couplers"><rect x="-26" y={y} width="52" height="16" rx="3"/><path d={`M -19 ${y+2} v12 M19 ${y+2} v12`}/></g>)}
      <g className="conduit-clamps" transform={`translate(0 ${(top+918)/2})`}><rect x="-31" y="-6" width="62" height="12" rx="3"/><circle cx="-26" r="2.5"/><circle cx="26" r="2.5"/></g>
      <text y={top+168} textAnchor="middle">{metal ? '金屬管' : 'PVC 管'}</text>
    </g>)}
  </svg>;
}
