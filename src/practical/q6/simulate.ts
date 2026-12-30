export type ProximityAction = 'cos-toggle' | 'pc-pulse' | 'trip' | 'reset-overload' | 'panel-power' | 'switch-a' | 'switch-b' | 'check-socket';
export type ProximityCheck = 'cos-on' | 'pc-start' | 'pc-stop' | 'pc-repeat' | 'cos-off' | 'overload' | 'reset' | 'panel-power' | 'switch-a' | 'switch-b' | 'check-socket';
export const requiredProximityChecks: ProximityCheck[] = ['cos-on', 'pc-start', 'pc-stop', 'pc-repeat', 'cos-off', 'overload', 'reset', 'panel-power', 'switch-a', 'switch-b', 'check-socket'];

export interface ProximityState {
  cosOn: boolean;
  motorRunning: boolean;
  stoppedByPulse: boolean;
  overload: boolean;
  indicators: { green: boolean; red: boolean; buzzer: boolean };
  panel: { powered: boolean; switchA: 1 | 2; switchB: 1 | 2; lightOn: boolean; pilotOn: boolean; socketOn: boolean };
  tested: ProximityCheck[];
}

export const initialProximityState: ProximityState = {
  cosOn: false, motorRunning: false, stoppedByPulse: false, overload: false,
  indicators: { green: true, red: false, buzzer: false },
  panel: { powered: false, switchA: 1, switchB: 1, lightOn: false, pilotOn: false, socketOn: false },
  tested: [],
};

const mark = (tested: ProximityCheck[], check: ProximityCheck) => tested.includes(check) ? tested : [...tested, check];

function outputs(state: ProximityState): ProximityState {
  const motorRunning = state.cosOn && !state.overload && state.motorRunning;
  return { ...state, motorRunning,
    indicators: { green: !motorRunning, red: motorRunning, buzzer: state.overload },
    panel: { ...state.panel, lightOn: state.panel.powered && state.panel.switchA === state.panel.switchB,
      pilotOn: state.panel.powered && state.panel.switchA !== state.panel.switchB, socketOn: state.panel.powered },
  };
}

export function nextProximityState(state: ProximityState, action: ProximityAction): ProximityState {
  let next = state;
  switch (action) {
    case 'cos-toggle':
      next = state.cosOn
        ? { ...state, cosOn: false, motorRunning: false, stoppedByPulse: false, tested: state.motorRunning ? mark(state.tested, 'cos-off') : state.tested }
        : { ...state, cosOn: true, tested: mark(state.tested, 'cos-on') };
      break;
    case 'pc-pulse':
      if (state.cosOn && !state.overload) {
        const check = state.motorRunning ? 'pc-stop' : state.stoppedByPulse ? 'pc-repeat' : 'pc-start';
        next = { ...state, motorRunning: !state.motorRunning, stoppedByPulse: state.motorRunning, tested: mark(state.tested, check) };
      }
      break;
    case 'trip':
      if (state.motorRunning && !state.overload) next = { ...state, motorRunning: false, overload: true, tested: mark(state.tested, 'overload') };
      break;
    case 'reset-overload':
      if (state.overload) next = { ...state, overload: false, tested: mark(state.tested, 'reset') };
      break;
    case 'panel-power':
      next = { ...state, panel: { ...state.panel, powered: !state.panel.powered }, tested: state.panel.powered ? state.tested : mark(state.tested, 'panel-power') };
      break;
    case 'switch-a':
    case 'switch-b':
      if (state.panel.powered) {
        const key = action === 'switch-a' ? 'switchA' : 'switchB';
        next = { ...state, panel: { ...state.panel, [key]: state.panel[key] === 1 ? 2 : 1 }, tested: mark(state.tested, action) };
      }
      break;
    case 'check-socket':
      if (state.panel.powered) next = { ...state, tested: mark(state.tested, 'check-socket') };
  }
  return outputs(next);
}
