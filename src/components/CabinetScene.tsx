/** Original, schematic cabinet backdrop. Interactive parts and wires are rendered above it. */
export function CabinetScene() {
  const fasteners = [[37, 38], [947, 38], [37, 724], [947, 724], [991, 38], [1343, 38], [991, 724], [1343, 724]];
  const hinges = [128, 347, 566];
  return <svg className="cabinet-scene" viewBox="0 0 1380 1120" role="img" aria-label="雙門配電箱、固定軌道與箱外配管示意">
    <defs>
      <linearGradient id="cabinet-frame" x1="0" x2="1" y1="0" y2=".25"><stop stopColor="#48565c"/><stop offset=".16" stopColor="#d9ddda"/><stop offset=".48" stopColor="#8e989a"/><stop offset=".8" stopColor="#d3d6d1"/><stop offset="1" stopColor="#48555a"/></linearGradient>
      <linearGradient id="cabinet-plate" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#cbd0cb"/><stop offset=".4" stopColor="#aab1af"/><stop offset=".75" stopColor="#bec3bf"/><stop offset="1" stopColor="#929b9b"/></linearGradient>
      <linearGradient id="door-plate" x1="0" x2="1" y1="0" y2=".8"><stop stopColor="#c3c9c6"/><stop offset=".55" stopColor="#a0a9a9"/><stop offset="1" stopColor="#d0d3cd"/></linearGradient>
      <linearGradient id="din-rail" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#f1f3ec"/><stop offset=".18" stopColor="#8e9b9c"/><stop offset=".55" stopColor="#d9dfdc"/><stop offset="1" stopColor="#52646b"/></linearGradient>
      <pattern id="metal-grain" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M 0 1 H 7 M 0 5 H 7" stroke="#fff" strokeOpacity=".08"/></pattern>
      <filter id="cabinet-shadow" x="-20%" y="-20%" width="150%" height="150%"><feDropShadow dx="8" dy="12" stdDeviation="8" floodColor="#000" floodOpacity=".75"/></filter>
    </defs>
    <g filter="url(#cabinet-shadow)">
      <rect x="13" y="16" width="954" height="733" rx="5" fill="url(#cabinet-frame)" stroke="#39464d" strokeWidth="4"/>
      <rect x="26" y="29" width="928" height="706" rx="2" fill="#69777c" stroke="#e0e4dc" strokeWidth="3"/>
      <rect x="42" y="49" width="895" height="669" fill="url(#cabinet-plate)" stroke="#768588" strokeWidth="3"/>
      <rect x="42" y="49" width="895" height="669" fill="url(#metal-grain)"/>
      <rect x="967" y="16" width="400" height="733" rx="5" fill="url(#cabinet-frame)" stroke="#34434b" strokeWidth="4"/>
      <rect x="980" y="29" width="374" height="706" rx="2" fill="#5b6a71" stroke="#d9dfd8" strokeWidth="3"/>
      <rect x="996" y="49" width="342" height="669" fill="url(#door-plate)" stroke="#7d8c8e" strokeWidth="3"/>
      <rect x="996" y="49" width="342" height="669" fill="url(#metal-grain)"/>
      <path d="M 53 58 H 929 M 53 706 H 929 M 1006 59 H 1329 M 1006 706 H 1329" stroke="#f3f3e9" strokeOpacity=".55" strokeWidth="3"/>
      <path d="M 935 43 V 721 M 998 43 V 721" stroke="#4b595d" strokeWidth="8"/>
      {hinges.map((y) => <g key={y}><rect x="951" y={y-24} width="32" height="48" rx="5" fill="url(#din-rail)" stroke="#506169" strokeWidth="3"/><path d={`M 967 ${y-21} V ${y+21}`} stroke="#e3e8e1" strokeWidth="3"/></g>)}
      <rect x="1315" y="330" width="16" height="74" rx="4" fill="#41545c" stroke="#d4dbd7" strokeWidth="3"/><rect x="1319" y="345" width="11" height="30" rx="4" fill="#aebfbe"/>
      {fasteners.map(([x,y]) => <g key={`${x}-${y}`}><circle cx={x} cy={y} r="6" fill="#d8dfd9" stroke="#576970" strokeWidth="2"/><path d={`M ${x-3} ${y} H ${x+3}`} stroke="#617178" strokeWidth="2"/></g>)}
      {[154, 342, 524, 694].map((y) => <g key={y}><rect x="60" y={y-6} width="858" height="13" rx="2" fill="url(#din-rail)" stroke="#687a81"/><path d={`M 65 ${y-1} H 913`} stroke="#eef0e9" strokeOpacity=".65" strokeWidth="2"/>{Array.from({length: 34}, (_, i) => <rect key={i} x={75+i*25} y={y-2} width="8" height="5" fill="#53636a" opacity=".6"/>)}</g>)}
      {[268, 471, 665].map((y) => <g key={y}><rect x="1008" y={y-5} width="318" height="12" rx="2" fill="url(#din-rail)" stroke="#62737a"/><path d={`M 1011 ${y-1} H 1323`} stroke="#e7ebe4" strokeWidth="2"/></g>)}
      <rect x="552" y="57" width="142" height="25" rx="2" fill="#e8e7dc" stroke="#718086"/><text x="623" y="74" textAnchor="middle">電機控制箱</text>
      <rect x="1082" y="57" width="165" height="25" rx="2" fill="#e8e7dc" stroke="#718086"/><text x="1164" y="74" textAnchor="middle">箱門操作面板</text>
      <rect x="841" y="68" width="70" height="26" rx="2" fill="#263942"/><text x="876" y="86" textAnchor="middle" fill="#f1f6ec">B11 · 02</text>
      {[210,810,1150,1235].map((x) => <g key={x}><rect x={x-23} y="728" width="46" height="20" rx="3" fill="#63747b" stroke="#dbe2dd" strokeWidth="3"/><ellipse cx={x} cy="748" rx="14" ry="6" fill="#34464d" stroke="#9daeb1" strokeWidth="2"/></g>)}
    </g>
  </svg>;
}
