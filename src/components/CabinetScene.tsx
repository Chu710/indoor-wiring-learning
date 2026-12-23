/** The fixed cabinet is a teaching illustration; terminals are live components above it. */
export function CabinetScene() {
  const screws = [[34, 37], [672, 37], [34, 880], [672, 880], [718, 37], [1346, 37], [718, 880], [1346, 880]];
  return <svg className="cabinet-scene" viewBox="0 0 1380 1250" role="img" aria-label="左右雙開配電箱、固定線槽與箱外配管示意">
    <defs>
      <linearGradient id="frame-metal"><stop stopColor="#657075"/><stop offset=".48" stopColor="#c2c9c7"/><stop offset="1" stopColor="#59656b"/></linearGradient>
      <linearGradient id="panel-metal" x2="0" y2="1"><stop stopColor="#b2bab9"/><stop offset="1" stopColor="#8f9b9d"/></linearGradient>
      <linearGradient id="rail-metal" x2="0" y2="1"><stop stopColor="#e1e7e5"/><stop offset=".5" stopColor="#8c999c"/><stop offset="1" stopColor="#e5e9e4"/></linearGradient>
      <filter id="panel-shadow"><feDropShadow dx="5" dy="9" stdDeviation="6" floodOpacity=".55"/></filter>
    </defs>
    <g filter="url(#panel-shadow)">
      <rect x="12" y="12" width="677" height="894" rx="5" fill="url(#frame-metal)" stroke="#344349" strokeWidth="5"/>
      <rect x="29" y="29" width="644" height="858" fill="url(#panel-metal)" stroke="#dce2df" strokeWidth="3"/>
      <rect x="694" y="12" width="674" height="894" rx="5" fill="url(#frame-metal)" stroke="#344349" strokeWidth="5"/>
      <rect x="711" y="29" width="639" height="858" fill="url(#panel-metal)" stroke="#dce2df" strokeWidth="3"/>
      <path d="M 690 16 V 902" stroke="#303d43" strokeWidth="9"/>
      {[170, 440, 710].map(y => <g key={y}><rect x="678" y={y} width="24" height="62" rx="5" fill="url(#rail-metal)" stroke="#596971" strokeWidth="3"/><path d={`M 690 ${y+6} V ${y+56}`} stroke="#46575d" strokeWidth="3"/></g>)}
      {[150, 365, 585, 770].map(y => <g key={y}><rect x="47" y={y} width="610" height="12" fill="url(#rail-metal)" stroke="#6d7c80"/><rect x="731" y={y} width="600" height="12" fill="url(#rail-metal)" stroke="#6d7c80"/></g>)}
      <rect x="48" y="48" width="138" height="26" fill="#e6e9e3" stroke="#71838a"/><text x="117" y="67" textAnchor="middle">電機控制箱</text>
      <rect x="730" y="48" width="150" height="26" fill="#e6e9e3" stroke="#71838a"/><text x="805" y="67" textAnchor="middle">箱門操作面板</text>
      <rect x="1203" y="49" width="110" height="26" fill="#253840"/><text x="1258" y="68" textAnchor="middle" fill="#f4f3e8">B11・第 2 題</text>
      {screws.map(([x,y]) => <g key={`${x}-${y}`}><circle cx={x} cy={y} r="6" fill="#d9e1dc" stroke="#54666e" strokeWidth="2"/><path d={`M ${x-3} ${y} H ${x+3}`} stroke="#65757b" strokeWidth="2"/></g>)}
      {[130, 390, 830, 1180].map(x => <g key={x}><rect x={x-23} y="896" width="46" height="21" rx="3" fill="#77888c" stroke="#d6dfdc" strokeWidth="3"/><ellipse cx={x} cy="916" rx="13" ry="5" fill="#3e5159"/></g>)}
    </g>
  </svg>;
}
