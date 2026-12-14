import type { WiringSegment } from '../types';

export const q4WiringSegments: WiringSegment[] = [
  { id: 'supply', title: '第一段：電源與保護', description: '接妥單相電源、NFB 與兩只控制保險絲。', netIndexes: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
  { id: 'start', title: '第二段：啟動與停止', description: '接妥 PB1、PB2、X、MC1 與第一只計時電驛。', netIndexes: [9, 10, 11] },
  { id: 'alternate', title: '第三段：兩部馬達交替', description: '接妥 TR1、TR2、MC1、MC2 與交替接點。', netIndexes: [12, 13, 14, 15, 16, 17] },
  { id: 'alarm', title: '第四段：過載與指示', description: '接妥兩只積熱電驛、停止／運轉燈與蜂鳴器。', netIndexes: [6, 7, 8, 15, 16, 17, 18] },
  { id: 'motors', title: '第五段：馬達與接地', description: '接妥 TB4／TB6、TB1／TB7、兩部馬達與保護接地。', netIndexes: [19, 20, 21, 22, 23, 24, 25, 26, 27] },
  { id: 'panel', title: '第六段：分電盤', description: '接妥照明、兩只三路開關的燈光指示端子、專用插座及接地。', netIndexes: [28, 29, 30, 31, 32, 33, 34] },
];
