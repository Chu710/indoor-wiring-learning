import type { Part } from './types';

export function partVisualHeight(part: Pick<Part, 'terminals'>): number {
  return Math.max(84, 60 + Math.ceil(part.terminals.length / 2) * 24, ...part.terminals.map(pin => pin.y + 30));
}
