import { describe, expect, it } from 'vitest';
import { validatePracticalWiring } from '../validate';
import type { Wire } from '../types';
import { b11Question6 } from './question';

const referenceWires: Wire[] = b11Question6.referenceNets.flatMap((net, netIndex) => net.slice(1).map((to, index) => ({
  id: `q6-${netIndex}-${index}`, from: net[index], to,
  color: net.includes('earth.PE') ? 'green' : 'red', createdAt: 1,
})));

describe('sixth-question teaching circuit', () => {
  it('has unique terminal assignments and a valid reference', () => {
    const terminalIds = b11Question6.parts.flatMap((part) => part.terminals.map((terminal) => terminal.id));
    const netIds = b11Question6.referenceNets.flat();
    expect(new Set(terminalIds).size).toBe(terminalIds.length);
    expect(new Set(netIds).size).toBe(netIds.length);
    expect(netIds.every((id) => terminalIds.includes(id))).toBe(true);
    expect(validatePracticalWiring(b11Question6, referenceWires)).toEqual([]);
  });

  it('requires the proximity loop and rejects a supply short', () => {
    expect(validatePracticalWiring(b11Question6, referenceWires.slice(1)).length).toBeGreaterThan(0);
    expect(validatePracticalWiring(b11Question6, [...referenceWires, {
      id: 'short', from: 'supply.A', to: 'supply.B', color: 'red', createdAt: 2,
    }]).some((issue) => issue.kind === 'danger')).toBe(true);
  });
});
