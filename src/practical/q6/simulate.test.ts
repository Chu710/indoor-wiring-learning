import { describe, expect, it } from 'vitest';
import type { Wire } from '../types';
import { nextWiredProximityState } from './circuit';
import { b11Question6 } from './question';
import { initialProximityState, nextProximityState, requiredProximityChecks, type ProximityAction } from './simulate';

const referenceWires: Wire[] = b11Question6.referenceNets.flatMap((net, n) => net.slice(1).map((to, i) => ({
  id: `reference-${n}-${i}`, from: net[i], to, color: net.includes('earth.PE') ? 'green' : 'red', createdAt: 1,
})));
const step = (...actions: ProximityAction[]) => actions.reduce(nextProximityState, initialProximityState);

describe('sixth-question proximity alternating operation', () => {
  it('requires repeated proximity pulses in one COS ON cycle', () => {
    const restarted = step('cos-toggle', 'pc-pulse', 'pc-pulse', 'cos-toggle', 'cos-toggle', 'pc-pulse');
    expect(restarted.tested).not.toContain('pc-repeat');
    const repeated = nextProximityState(nextProximityState(restarted, 'pc-pulse'), 'pc-pulse');
    expect(repeated.tested).toContain('pc-repeat');
  });
  it('blocks operation until reference wiring is complete and safe', () => {
    expect(nextWiredProximityState(initialProximityState, 'cos-toggle', b11Question6, referenceWires).cosOn).toBe(true);
    expect(nextWiredProximityState(initialProximityState, 'cos-toggle', b11Question6, referenceWires.slice(1)).cosOn).toBe(false);
  });

  it('alternates run and stop, and turns off immediately at COS OFF', () => {
    const running = step('cos-toggle', 'pc-pulse');
    expect(running.indicators).toEqual({ green: false, red: true, buzzer: false });
    const stopped = nextProximityState(running, 'pc-pulse');
    expect(stopped.indicators).toEqual({ green: true, red: false, buzzer: false });
    expect(nextProximityState(running, 'cos-toggle').motorRunning).toBe(false);
    expect(nextProximityState(initialProximityState, 'pc-pulse')).toEqual(initialProximityState);
  });

  it('stops on overload, sounds alarm, and needs a new PC trigger after reset', () => {
    const tripped = step('cos-toggle', 'pc-pulse', 'trip');
    expect(tripped.indicators).toEqual({ green: true, red: false, buzzer: true });
    expect(nextProximityState(tripped, 'pc-pulse')).toEqual(tripped);
    const reset = nextProximityState(tripped, 'reset-overload');
    expect(reset.motorRunning).toBe(false);
    expect(nextProximityState(reset, 'pc-pulse').motorRunning).toBe(true);
  });

  it('covers every completion check including the panel', () => {
    const completed = step('cos-toggle', 'pc-pulse', 'pc-pulse', 'pc-pulse', 'cos-toggle', 'cos-toggle', 'pc-pulse', 'trip', 'reset-overload', 'panel-power', 'switch-a', 'switch-b', 'check-socket');
    expect(completed.tested).toEqual(requiredProximityChecks);
    expect(completed.panel.lightOn).toBe(true);
    expect(completed.panel.pilotOn).toBe(false);
  });
});
