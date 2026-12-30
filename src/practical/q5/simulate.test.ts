import { describe, expect, it } from 'vitest';
import { b11Question5 } from './question';
import { referenceWires } from './question.test';
import { nextWiredElevatorState } from './circuit';
import { initialElevatorState, nextElevatorState, requiredElevatorChecks, type ElevatorAction } from './simulate';

const step = (...actions: ElevatorAction[]) => actions.reduce(nextElevatorState, initialElevatorState);

it('retains the first interruption while descending and never resumes with an active stop', () => {
  const stopped = step('pb3', 'pb1', 'arrive2', 'pb2', 'ems', 'power-toggle', 'power-toggle', 'pb3');
  expect(stopped).toMatchObject({ moving: null, pending: 'down', emergency: true, interruption: 'emergency' });
  const resumed = nextElevatorState(nextElevatorState(stopped, 'clear-ems'), 'pb3');
  expect(resumed.moving).toBe('down');
  expect(resumed.tested).toContain('emergency-resume');
  expect(resumed.tested).not.toContain('power-resume');
  expect(nextElevatorState(resumed, 'arrive1')).toMatchObject({ moving: null, floor: 1, pending: null });
});

it('holds the emergency stop pressed during a power failure until explicitly released', () => {
  const stopped = step('pb3', 'pb1', 'power-toggle', 'ems', 'power-toggle', 'pb3');
  expect(stopped).toMatchObject({ powered: true, emergency: true, moving: null, interruption: 'power' });
});

describe('fifth-question elevator', () => {
  it('requires a safe complete wiring model before any operation', () => {
    expect(nextWiredElevatorState(initialElevatorState, 'pb3', b11Question5, referenceWires).armed).toBe(true);
    expect(nextWiredElevatorState(initialElevatorState, 'pb3', b11Question5, referenceWires.slice(1)).armed).toBe(false);
    expect(nextWiredElevatorState(initialElevatorState, 'pb3', b11Question5, [...referenceWires, { id: 'short', from: 'supply.A', to: 'supply.B', color: 'red', createdAt: 2 }]).armed).toBe(false);
  });

  it('travels to both floors and turns off each travel indicator at its limit', () => {
    expect(step('pb1').moving).toBeNull();
    expect(step('pb3', 'pb1')).toMatchObject({ floor: 1, moving: 'up', indicators: { up: true, down: false } });
    expect(step('pb3', 'pb1', 'arrive2')).toMatchObject({ floor: 2, moving: null, indicators: { up: false, down: false } });
    expect(step('pb3', 'pb1', 'arrive2', 'pb2', 'arrive1')).toMatchObject({ floor: 1, moving: null, indicators: { up: false, down: false } });
  });

  it('stops on EMS, overload and power loss, then requires PB3 to resume', () => {
    for (const [interrupt, clear] of [['ems', 'clear-ems'], ['trip', 'reset-overload'], ['power-toggle', 'power-toggle']] as const) {
      const stopped = step('pb3', 'pb1', interrupt);
      expect(stopped.moving).toBeNull();
      expect(stopped.pending).toBe('up');
      expect(nextElevatorState(stopped, 'pb1').moving).toBeNull();
      const cleared = nextElevatorState(stopped, clear);
      expect(cleared.moving).toBeNull();
      expect(nextElevatorState(cleared, 'pb3').moving).toBe('up');
    }
  });

  it('checks lamp pilots, socket and the full operation sequence', () => {
    expect(step('panel-power').panel).toMatchObject({ lightOn: true, pilotOn: false, socketOn: true });
    expect(step('panel-power', 'switch-a').panel).toMatchObject({ lightOn: false, pilotOn: true });
    const completed = step('pb3', 'pb1', 'arrive2', 'pb2', 'arrive1', 'pb1', 'ems', 'clear-ems', 'pb3', 'trip', 'reset-overload', 'pb3', 'power-toggle', 'power-toggle', 'pb3', 'panel-power', 'switch-a', 'switch-b', 'check-socket');
    expect(completed.tested).toEqual(requiredElevatorChecks);
  });
});
