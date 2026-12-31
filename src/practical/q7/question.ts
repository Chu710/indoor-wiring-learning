import { publicAssetPath } from '../../config/publicAssetPath';
import { cabinetPosition } from '../cabinetLayout';
import type { Part, PracticalQuestion, WireColor } from '../types';

function part(id: string, name: string, kind: Part['kind'], pins: string) {
  return cabinetPosition(7, {
    id, name, kind, x: 0, y: 0,
    terminals: pins.split(' ').map((label, i) => ({
      id: id + '.' + label, partId: id, label, x: i % 2 ? 106 : 0, y: 52 + Math.floor(i / 2) * 24,
      allowedColors: (label === 'PE' ? ['green'] : ['red', 'white', 'black']) as WireColor[],
    })),
  });
}

const contactor = 'A1 A2 NO13 NO14 NC21 NC22 NC31 NC32 P1L P1T P2L P2T P3L P3T';
const stages = [
  {
    id: 'feed', title: '第一段：兩路控制電源', description: '由 NFB1、NFB2 分別引接兩組控制保險絲，灰色虛線已預接。',
    nets: [
      ['nfb.T1', 'df1.L'], ['nfb.T2', 'df2.L'],
      ['nfb2.T1', 'df3.L'], ['nfb2.T2', 'df4.L'],
    ],
  },
  {
    id: 'normal', title: '第二段：常用電源與延時', description: '核對 W1、輔助電驛 X、TR1、MC1 自保持及 MC2 常閉接點。',
    nets: [
      ['df1.T','mc1.NC31','relay-x.NO13','mc1.NO13','tr1.NO13','tb2.1','tb3.1','lamp-w1.1'],
      ['mc1.NC32','relay-x.A1'], ['relay-x.NO14','tr1.A1'],
      ['tr1.NO14','mc1.NO14','mc1.A1'], ['mc1.A2','mc2.NC21'],
      ['df2.T','mc2.NC22','tr1.A2','relay-x.A2','tb2.2','tb3.2','lamp-w1.2'],
    ],
  },
  {
    id: 'backup', title: '第三段：備用電源與互鎖', description: '核對 W2、TR2、MC2 自保持，以及 MC1 與 X 的常閉接點。',
    nets: [
      ['df3.T','mc1.NC21','tb2.5','tb3.5','lamp-w2.1'],
      ['mc1.NC22','mc2.NO13','tr2.NO13','mc2.NC31'], ['mc2.NC32','tr2.A1'],
      ['tr2.NO14','mc2.NO14','mc2.A1'], ['mc2.A2','relay-x.NC21'],
      ['df4.T','relay-x.NC22','tr2.A2','tb2.6','tb3.6','lamp-w2.2'],
    ],
  },
  {
    id: 'output', title: '第四段：負載側與紅燈', description: '按附圖（二）核對兩只接觸器負載側的 B、N、A，接至分電盤及紅燈 R。',
    nets: [
      ['mc1.P1T','mc2.P1T','panel-main.B','tb2.3','tb3.3','lamp-r.1'],
      ['mc1.P2T','mc2.P2T','panel-main.N'],
      ['mc1.P3T','mc2.P3T','panel-main.A','tb2.4','tb3.4','lamp-r.2'],
    ],
  },
  {
    id: 'panel', title: '第五段：分路與接地', description: '接妥廚房插座、開關盒與管路接地，並引接照明分路。T、TB、TN 分別對應 A、B、N。',
    nets: [
      ['panel-main.T','socket-breaker.L'], ['panel-main.TN','socket-breaker.N','light.N'],
      ['socket-breaker.T','socket.L'], ['socket-breaker.TN','socket.N'],
      ['earth.PE','socket.PE','box.PE','emt.PE'],
      ['panel-main.TB','light-breaker.L'],
    ],
  },
  {
    id: 'light', title: '第六段：兩地控制照明', description: '接妥兩只三路開關、開關指示燈與白熾燈。',
    nets: [
      ['light-breaker.T','switch-a.C','switch-a.PH','switch-b.PH'],
      ['switch-a.1','switch-b.1'], ['switch-a.2','switch-b.2'],
      ['switch-b.C','light.L','switch-a.PL','switch-b.PL'],
    ],
  },
];

export const b11Question7: PracticalQuestion = {
  id: 'b11-q7-power-transfer', number: 7, available: true, simulatorKind: 'power-transfer',
  title: 'B11 第七題｜常用電源與備用電源自動切換',
  source: '007003B11.pdf，第七題工作說明、單線圖及附圖（一）至（三），印刷頁 70–76',
  schematic: {
    src: publicAssetPath(import.meta.env.BASE_URL, 'b11-q7-official-schematic.png'),
    alt: 'B11 第七題官方常用電源與備用電源自動切換控制電路圖',
    sourceLabel: '勞動部 007003B11 第七題附圖（二），印刷頁 75',
  },
  parts: [
    part('supply','常用電源 TB4','supply','A B N'),
    part('nfb','常用開關 NFB1','breaker','L1 L2 T1 T2'),
    part('standby','備用電源 TB1','supply','A B N'),
    part('nfb2','備用開關 NFB2','breaker','L1 L2 T1 T2'),
    part('mc1','常用接觸器 MC1','contactor',contactor),
    part('mc2','備用接觸器 MC2','contactor',contactor),
    part('tr1','常用延時 TR1','relay','A1 A2 NO13 NO14'),
    part('tr2','備用延時 TR2','relay','A1 A2 NO13 NO14'),
    ...[1,2,3,4].map(i => part('df' + i,'保險絲 D-F' + i,'fuse','L T')),
    part('relay-x','輔助電驛 X','relay','A1 A2 NO13 NO14 NC21 NC22'),
    part('tb2','箱內端子 TB2','terminal-block','1 2 3 4 5 6'),
    part('tb3','箱門端子 TB3','terminal-block','1 2 3 4 5 6'),
    part('lamp-w1','常用白燈 W1','lamp','1 2'),
    part('lamp-r','負載紅燈 R','lamp','1 2'),
    part('lamp-w2','備用白燈 W2','lamp','1 2'),
    part('panel-main','分電盤進出線','supply','A T B TB N TN'),
    part('socket-breaker','插座漏電開關 20A','breaker','L T N TN'),
    part('light-breaker','電燈分路 15A','breaker','L T'),
    part('panel-earth','接地極端子 E','earth','PE'),
    part('earth','分電盤接地 G','earth','PE'),
    part('box','插座盒接地','earth','PE'),
    part('emt','管路接地','earth','PE'),
    part('socket','廚房專用插座','socket','L N PE'),
    part('switch-a','三路開關 1','selector','C 1 2 PH PL'),
    part('switch-b','三路開關 2','selector','C 1 2 PH PL'),
    part('light','白熾燈','lamp','L N'),
  ],
  // The drawing's dashed inputs are already wired. The distribution panel's
  // internal buses are abstracted as paired input/output terminals.
  fixedConnections: [
    ['supply.A','nfb.L1'], ['supply.B','nfb.L2'], ['supply.N','mc1.P2L'],
    ['nfb.T1','mc1.P3L'], ['nfb.T2','mc1.P1L'],
    ['standby.A','nfb2.L1'], ['standby.B','nfb2.L2'], ['standby.N','mc2.P2L'],
    ['nfb2.T1','mc2.P3L'], ['nfb2.T2','mc2.P1L'], ['panel-earth.PE','earth.PE'],
  ],
  referenceNets: stages.flatMap(stage => stage.nets),
  segments: stages.map(({ nets, ...stage }, index) => {
    const start = stages.slice(0,index).flatMap(s => s.nets).length;
    return { ...stage, netIndexes: nets.map((_, i) => start + i) };
  }),
  functionalRules: stages.map(stage => ({
    id: stage.id, area: stage.title, message: stage.title + '尚未完成',
    terminals: stage.nets.flat(), guidance: stage.description,
  })),
  dangerPairs: [
    ['supply.A','supply.B'], ['standby.A','standby.B'],
    ...['A','B','N'].flatMap(a => ['A','B','N'].map((b): [string,string] => ['supply.' + a,'standby.' + b])),
    ['supply.A','supply.N'], ['supply.B','supply.N'], ['standby.A','standby.N'], ['standby.B','standby.N'],
    ['nfb.T1','nfb.T2'], ['nfb2.T1','nfb2.T2'], ['df1.T','df2.T'], ['df3.T','df4.T'],
    ['nfb.T1','nfb2.T1'], ['nfb.T2','nfb2.T2'], ['nfb.T1','nfb2.T2'], ['nfb.T2','nfb2.T1'],
    ['mc1.A2','mc2.NC22'], ['mc2.A2','relay-x.NC22'], ['mc1.NC21','mc1.NC22'],
    ['mc2.NC21','mc2.NC22'], ['relay-x.NC21','relay-x.NC22'],
    ['panel-main.A','panel-main.B'], ['panel-main.A','panel-main.N'], ['panel-main.B','panel-main.N'],
    ['panel-main.T','panel-main.TN'], ['panel-main.TB','panel-main.TN'], ['panel-main.T','panel-main.TB'],
    ['socket.L','socket.N'], ['light.L','light.N'],
    ...['nfb.T1','nfb.T2','nfb2.T1','nfb2.T2','panel-main.T','panel-main.TB','socket.L','light.L']
      .map((pin): [string,string] => ['earth.PE',pin]),
  ],
};
