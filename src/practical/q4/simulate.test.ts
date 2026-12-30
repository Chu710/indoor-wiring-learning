import { describe, expect, it } from 'vitest';
import { initialAlternatingState, nextAlternatingState, type AlternatingAction } from './simulate';

const step = (...actions: AlternatingAction[]) => actions.reduce(nextAlternatingState, initialAlternatingState);

describe('fourth-question alternating motors', () => {
  it('starts M1, alternates both ways, and stops both motors', () => {
    const first = step('start');
    expect(first).toMatchObject({ running: 'M1', lamps: { green: false, red: true }, buzzer: false });
    expect(nextAlternatingState(first, 'tick').running).toBe('M2');
    expect(step('start', 'tick', 'tick').running).toBe('M1');
    expect(step('start', 'tick', 'stop')).toMatchObject({ running: null, lamps: { green: true, red: false } });
  });

  it('stops and alarms on either overload, then requires reset and a new start', () => {
    for (const [trip, reset] of [['trip1', 'reset1'], ['trip2', 'reset2']] as const) {
      const alarm = step('start', trip);
      expect(alarm).toMatchObject({ running: null, buzzer: true });
      expect(nextAlternatingState(alarm, 'start').running).toBeNull();
      const restored = nextAlternatingState(alarm, reset);
      expect(restored).toMatchObject({ running: null, buzzer: false });
      expect(nextAlternatingState(restored, 'start').running).toBe('M1');
    }
  });

  it('credits only observable operations', () => {
    expect(step('tick', 'stop', 'trip1').tested).toEqual([]);
    expect(step('start', 'trip2').tested).not.toContain('trip2');
    expect(step('start', 'tick', 'trip1').tested).not.toContain('trip1');
    expect(step('start', 'tick', 'tick', 'stop', 'start', 'trip1', 'reset1', 'start', 'tick', 'trip2', 'reset2').tested).toEqual([
      'start', 'alternate-to-M2', 'alternate-to-M1', 'stop', 'trip1', 'reset1', 'trip2', 'reset2',
    ]);
  });

  it('tests the distribution board light switches and dedicated outlet', () => {
    const powered = step('panel-power');
    expect(powered.panel).toMatchObject({ powered: true, lightOn: true, pilotOn: false, socketOn: true });
    expect(nextAlternatingState(powered, 'switch-a').panel).toMatchObject({ lightOn: false, pilotOn: true });
    const changed = step('panel-power', 'switch-a', 'switch-b', 'check-socket');
    expect(changed.panel).toMatchObject({ lightOn: true, pilotOn: false });
    expect(changed.tested).toEqual(['panel-power', 'switch-a', 'switch-b', 'check-socket']);
    expect(nextAlternatingState(changed, 'panel-power').panel).toMatchObject({ powered: false, lightOn: false, pilotOn: false, socketOn: false });
  });
});
