import { describe, expect, it } from 'vitest';
import { b11Question4 } from './question';
import { validatePracticalWiring } from '../validate';
import type { Wire } from '../types';

const reference: Wire[] = b11Question4.referenceNets.flatMap((net, netIndex) => net.slice(1).map((to, index) => ({
  id: `q4-${netIndex}-${index}`, from: net[0], to,
  color: net.includes('earth.PE') ? 'green' : 'red', createdAt: 1,
})));

describe('B11 fourth question', () => {
  it('includes both motors, alternating controls and the distribution board loads', () => {
    const ids = new Set(b11Question4.parts.map((part) => part.id));
    for (const id of ['mc1', 'mc2', 'tr1', 'tr2', 'relay-x', 'thry1', 'thry2', 'motor1', 'motor2', 'pb1', 'pb2', 'lamp-g', 'lamp-r', 'buzzer', 'socket', 'light', 'switch-a', 'switch-b', 'earth']) {
      expect(ids.has(id), id).toBe(true);
    }
    const terminals = b11Question4.parts.flatMap((part) => part.terminals.map((pin) => pin.id));
    expect(new Set(terminals).size).toBe(terminals.length);
    expect(b11Question4.referenceNets.flat().every((id) => terminals.includes(id))).toBe(true);
    expect(new Set(b11Question4.referenceNets.flat()).size).toBe(b11Question4.referenceNets.flat().length);
  });

  it('labels the 110 V branch ratings stated by the official instructions', () => {
    expect(b11Question4.parts.find((part) => part.id === 'socket-breaker')?.name).toContain('20A');
    expect(b11Question4.parts.find((part) => part.id === 'light-breaker')?.name).toContain('15A');
    expect(b11Question4.parts.find((part) => part.id === 'socket')?.name).toContain('接地型');
  });

  it('requires both switch pilots between the lighting feed and switched lamp leg', () => {
    const netOf = (pin: string) => b11Question4.referenceNets.find((net) => net.includes(pin));
    expect(netOf('switch-a.PH')).toBe(netOf('switch-b.PH'));
    expect(netOf('switch-a.PH')).toBe(netOf('light-breaker.T'));
    expect(netOf('switch-a.PL')).toBe(netOf('switch-b.PL'));
    expect(netOf('switch-a.PL')).toBe(netOf('light.L'));
    expect(netOf('switch-a.PH')).not.toBe(netOf('switch-a.PL'));
    expect(validatePracticalWiring(b11Question4, reference.filter((wire) => wire.to !== 'switch-b.PL')).length).toBeGreaterThan(0);
  });

  it('follows the official TR1/X/MC2 path into the TR2 and MC2 coils', () => {
    const netOf = (terminal: string) => b11Question4.referenceNets.find((net) => net.includes(terminal));
    expect(netOf('relay-x.23')).toBe(netOf('tr1.11'));
    expect(netOf('relay-x.24')).toBe(netOf('mc2.43'));
    expect(netOf('tr1.12')).toBe(netOf('mc2.44'));
    expect(netOf('tr1.12')).toBe(netOf('tr2.A1'));
    expect(netOf('tr1.12')).toBe(netOf('tr2.11'));
    expect(netOf('tr2.12')).toBe(netOf('mc2.A1'));
    expect(netOf('mc2.14')).not.toBe(netOf('tr1.12'));
  });

  it('accepts reference wiring and rejects missing, crossed or ungrounded wiring', () => {
    expect(validatePracticalWiring(b11Question4, reference)).toEqual([]);
    expect(validatePracticalWiring(b11Question4, reference.slice(1)).length).toBeGreaterThan(0);
    expect(validatePracticalWiring(b11Question4, [...reference, { id: 'short', from: 'supply.A', to: 'supply.B', color: 'red', createdAt: 2 }]).some((item) => item.kind === 'danger')).toBe(true);
    expect(validatePracticalWiring(b11Question4, reference.filter((wire) => wire.to !== 'motor2.PE')).length).toBeGreaterThan(0);
  });

  it('places every device and terminal within the fourth-question work area', () => {
    for (const part of b11Question4.parts) {
      const height = Math.max(84, 60 + Math.ceil(part.terminals.length / 2) * 24);
      expect(part.x).toBeGreaterThanOrEqual(0);
      expect(part.x + 108).toBeLessThanOrEqual(1380);
      expect(part.y).toBeGreaterThanOrEqual(0);
      expect(part.y + height).toBeLessThanOrEqual(1000);
    }
  });
});
