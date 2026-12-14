import { describe, expect, it } from 'vitest';
import type { Wire } from '../types';
import { nextWiredAlternatingState } from './circuit';
import { b11Question4 } from './question';
import { initialAlternatingState } from './simulate';

const reference: Wire[] = b11Question4.referenceNets.flatMap((net, netIndex) => net.slice(1).map((to, index) => ({
  id: `q4-${netIndex}-${index}`, from: net[0], to,
  color: net.includes('earth.PE') ? 'green' : 'red', createdAt: 1,
})));

describe('fourth-question wired simulator', () => {
  it('runs only with complete safe wiring', () => {
    expect(nextWiredAlternatingState(initialAlternatingState, 'start', b11Question4, reference).running).toBe('M1');
    expect(nextWiredAlternatingState(initialAlternatingState, 'start', b11Question4, reference.slice(1)).running).toBeNull();
    const shorted = [...reference, { id: 'short', from: 'supply.A', to: 'supply.B', color: 'red' as const, createdAt: 2 }];
    expect(nextWiredAlternatingState(initialAlternatingState, 'start', b11Question4, shorted).running).toBeNull();
  });
});
