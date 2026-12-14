import { describe, expect, it } from 'vitest';
import type { Wire } from '../types';
import { validatePracticalWiring } from '../validate';
import { b11Question5 } from './question';

export const referenceWires: Wire[] = b11Question5.referenceNets.flatMap((net, netIndex) => net.slice(1).map((to, index) => ({
  id: `q5-${netIndex}-${index}`, from: net[0], to,
  color: net.includes('earth.PE') ? 'green' : 'red', createdAt: 1,
})));

describe('B11 fifth question', () => {
  it('covers elevator controls, both floors, protection, lighting and socket', () => {
    const ids = new Set(b11Question5.parts.map((part) => part.id));
    for (const id of ['nfb', 'pb3', 'ems', 'ls1', 'ls2', 'pb1', 'pb2', 'u-kr', 'd-kr', 'mcf', 'mcr', 'thry', 'tb8', 'motor', 'earth', 'switch-a', 'switch-b', 'light', 'socket']) expect(ids.has(id), id).toBe(true);
    expect(b11Question5.segments).toHaveLength(5);
    expect(b11Question5.segments.flatMap((segment) => segment.netIndexes).sort((a, b) => a - b)).toEqual(b11Question5.referenceNets.map((_, index) => index));
  });

  it('has unique known terminals and fits the stage', () => {
    const terminals = b11Question5.parts.flatMap((part) => part.terminals.map((pin) => pin.id));
    expect(new Set(terminals).size).toBe(terminals.length);
    expect(new Set(b11Question5.referenceNets.flat()).size).toBe(b11Question5.referenceNets.flat().length);
    expect(b11Question5.referenceNets.flat().every((pin) => terminals.includes(pin))).toBe(true);
    for (const part of b11Question5.parts) {
      expect(part.x + 108).toBeLessThanOrEqual(1380);
      expect(part.y + Math.max(84, 60 + Math.ceil(part.terminals.length / 2) * 24)).toBeLessThanOrEqual(1000);
    }
  });

  it('accepts the teaching reference and catches missing, shorted or ungrounded wires', () => {
    expect(validatePracticalWiring(b11Question5, referenceWires)).toEqual([]);
    expect(validatePracticalWiring(b11Question5, referenceWires.slice(1)).length).toBeGreaterThan(0);
    expect(validatePracticalWiring(b11Question5, [...referenceWires, { id: 'short', from: 'supply.A', to: 'supply.B', color: 'red', createdAt: 2 }]).some((issue) => issue.kind === 'danger')).toBe(true);
    expect(validatePracticalWiring(b11Question5, referenceWires.filter((wire) => wire.to !== 'motor.PE')).length).toBeGreaterThan(0);
  });
});
