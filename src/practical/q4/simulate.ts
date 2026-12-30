export type AlternatingAction = 'start' | 'stop' | 'tick' | 'trip1' | 'trip2' | 'reset1' | 'reset2' | 'panel-power' | 'switch-a' | 'switch-b' | 'check-socket';
export type AlternatingCheck = 'start' | 'alternate-to-M2' | 'alternate-to-M1' | 'stop' | 'trip1' | 'trip2' | 'reset1' | 'reset2' | 'panel-power' | 'switch-a' | 'switch-b' | 'check-socket';

export interface AlternatingState {
  running: 'M1' | 'M2' | null;
  overload1: boolean;
  overload2: boolean;
  lamps: { green: boolean; red: boolean };
  buzzer: boolean;
  panel: { powered: boolean; switchA: 1 | 2; switchB: 1 | 2; lightOn: boolean; pilotOn: boolean; socketOn: boolean };
  tested: AlternatingCheck[];
}

export const initialAlternatingState: AlternatingState = {
  running: null, overload1: false, overload2: false,
  lamps: { green: true, red: false }, buzzer: false, tested: [],
  panel: { powered: false, switchA: 1, switchB: 1, lightOn: false, pilotOn: false, socketOn: false },
};

function mark(tested: AlternatingCheck[], check: AlternatingCheck): AlternatingCheck[] {
  return tested.includes(check) ? tested : [...tested, check];
}

function outputs(state: AlternatingState): AlternatingState {
  const running = state.overload1 || state.overload2 ? null : state.running;
  return {
    ...state, running, lamps: { green: running === null, red: running !== null }, buzzer: state.overload1 || state.overload2,
    panel: { ...state.panel, lightOn: state.panel.powered && state.panel.switchA === state.panel.switchB, pilotOn: state.panel.powered && state.panel.switchA !== state.panel.switchB, socketOn: state.panel.powered },
  };
}

export function nextAlternatingState(state: AlternatingState, action: AlternatingAction): AlternatingState {
  let next = { ...state };
  switch (action) {
    case 'start':
      if (next.running === null && !next.overload1 && !next.overload2) next = { ...next, running: 'M1', tested: mark(next.tested, 'start') };
      break;
    case 'stop':
      if (next.running !== null) next = { ...next, running: null, tested: mark(next.tested, 'stop') };
      break;
    case 'tick':
      if (next.running === 'M1') next = { ...next, running: 'M2', tested: mark(next.tested, 'alternate-to-M2') };
      else if (next.running === 'M2') next = { ...next, running: 'M1', tested: mark(next.tested, 'alternate-to-M1') };
      break;
    case 'trip1':
    case 'trip2': {
      if (next.running === null) break;
      const first = action === 'trip1';
      const matchingMotor = next.running === (first ? 'M1' : 'M2');
      next = { ...next, running: null, overload1: first || next.overload1, overload2: !first || next.overload2,
        tested: matchingMotor ? mark(next.tested, action) : next.tested };
      break;
    }
    case 'reset1':
      if (next.overload1) next = { ...next, overload1: false, tested: mark(next.tested, 'reset1') };
      break;
    case 'reset2':
      if (next.overload2) next = { ...next, overload2: false, tested: mark(next.tested, 'reset2') };
      break;
    case 'panel-power':
      next = { ...next, panel: { ...next.panel, powered: !next.panel.powered }, tested: next.panel.powered ? next.tested : mark(next.tested, 'panel-power') };
      break;
    case 'switch-a':
      if (next.panel.powered) next = { ...next, panel: { ...next.panel, switchA: next.panel.switchA === 1 ? 2 : 1 }, tested: mark(next.tested, 'switch-a') };
      break;
    case 'switch-b':
      if (next.panel.powered) next = { ...next, panel: { ...next.panel, switchB: next.panel.switchB === 1 ? 2 : 1 }, tested: mark(next.tested, 'switch-b') };
      break;
    case 'check-socket':
      if (next.panel.powered) next = { ...next, tested: mark(next.tested, 'check-socket') };
      break;
  }
  return outputs(next);
}
