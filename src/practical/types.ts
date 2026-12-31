export type WireColor = 'red' | 'white' | 'black' | 'green';

export interface Terminal {
  id: string;
  label: string;
  partId: string;
  x: number;
  y: number;
  allowedColors: WireColor[];
}

export interface Part {
  id: string;
  name: string;
  kind: 'supply' | 'breaker' | 'fuse' | 'contactor' | 'overload' | 'button' | 'lamp' | 'buzzer' | 'motor' | 'terminal-block' | 'earth' | 'level-controller' | 'selector' | 'water-system' | 'relay' | 'socket';
  x: number;
  y: number;
  terminals: Terminal[];
}

export interface Wire {
  id: string;
  from: string;
  to: string;
  color: WireColor;
  createdAt: number;
}

export interface WiringQuestion {
  id: string;
  title: string;
  source: string;
  parts: Part[];
  referenceNets: string[][];
  fixedConnections: [string, string][];
  dangerPairs: [string, string][];
}

export interface Diagnostic {
  kind: 'danger' | 'structure' | 'function';
  message: string;
  terminals: string[];
  area: string;
  guidance: string;
}

export interface WiringSegment {
  id: string;
  title: string;
  description: string;
  netIndexes: number[];
}

export type PracticalQuestionId = 'b11-q1-liquid-level' | 'b11-q2-internal-wireway-v5' | 'b11-q3-motor-fault-alarm' | 'b11-q4-alternating-motors' | 'b11-q5-elevator' | 'b11-q6-proximity-alternating' | 'b11-q7-power-transfer';
export type SimulatorKind = 'liquid-level' | 'reverse-motor' | 'fault-alarm' | 'alternating-motors' | 'elevator' | 'proximity-alternating' | 'power-transfer';

export interface FunctionalRule {
  id: string;
  area: string;
  message: string;
  guidance: string;
  terminals: string[];
}

export interface PracticalQuestion extends WiringQuestion {
  id: PracticalQuestionId;
  number: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  available: boolean;
  simulatorKind: SimulatorKind;
  schematic: { src: string; alt: string; sourceLabel: string };
  segments: WiringSegment[];
  functionalRules?: FunctionalRule[];
}
