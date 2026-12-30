export type ElevatorAction = 'pb3' | 'pb1' | 'pb2' | 'arrive1' | 'arrive2' | 'ems' | 'clear-ems' | 'trip' | 'reset-overload' | 'power-toggle' | 'panel-power' | 'switch-a' | 'switch-b' | 'check-socket';
export type ElevatorCheck = 'arm' | 'up' | 'reach2' | 'down' | 'reach1' | 'emergency' | 'emergency-resume' | 'overload' | 'overload-resume' | 'power-loss' | 'power-resume' | 'panel-power' | 'switch-a' | 'switch-b' | 'check-socket';
export const requiredElevatorChecks: ElevatorCheck[] = ['arm', 'up', 'reach2', 'down', 'reach1', 'emergency', 'emergency-resume', 'overload', 'overload-resume', 'power-loss', 'power-resume', 'panel-power', 'switch-a', 'switch-b', 'check-socket'];
type Direction = 'up' | 'down';
type Interruption = 'emergency' | 'overload' | 'power' | null;

export interface ElevatorState {
  powered: boolean;
  armed: boolean;
  floor: 1 | 2;
  moving: Direction | null;
  pending: Direction | null;
  interruption: Interruption;
  emergency: boolean;
  overload: boolean;
  indicators: { up: boolean; down: boolean };
  panel: { powered: boolean; switchA: 1 | 2; switchB: 1 | 2; lightOn: boolean; pilotOn: boolean; socketOn: boolean };
  tested: ElevatorCheck[];
}

export const initialElevatorState: ElevatorState = {
  powered: true, armed: false, floor: 1, moving: null, pending: null, interruption: null,
  emergency: false, overload: false, indicators: { up: false, down: false },
  panel: { powered: false, switchA: 1, switchB: 1, lightOn: false, pilotOn: false, socketOn: false }, tested: [],
};

const mark = (tested: ElevatorCheck[], check: ElevatorCheck) => tested.includes(check) ? tested : [...tested, check];

function outputs(state: ElevatorState): ElevatorState {
  const moving = state.powered && state.armed && !state.emergency && !state.overload ? state.moving : null;
  return {
    ...state, moving, indicators: { up: moving === 'up', down: moving === 'down' },
    panel: { ...state.panel, lightOn: state.panel.powered && state.panel.switchA === state.panel.switchB,
      pilotOn: state.panel.powered && state.panel.switchA !== state.panel.switchB, socketOn: state.panel.powered },
  };
}

export function nextElevatorState(state: ElevatorState, action: ElevatorAction): ElevatorState {
  let next = { ...state };
  switch (action) {
    case 'pb3':
      if (state.powered && !state.emergency && !state.overload) {
        const resume = state.pending && (state.pending === 'up' ? state.floor === 1 : state.floor === 2) ? state.pending : null;
        const check = state.interruption && resume ? `${state.interruption}-resume` as ElevatorCheck : 'arm';
        next = { ...state, armed: true, moving: resume, pending: resume, interruption: null, tested: mark(state.tested, check) };
      }
      break;
    case 'pb1':
      if (state.powered && state.armed && !state.emergency && !state.overload && state.floor === 1 && !state.moving) next = { ...state, moving: 'up', pending: 'up', tested: mark(state.tested, 'up') };
      break;
    case 'pb2':
      if (state.powered && state.armed && !state.emergency && !state.overload && state.floor === 2 && !state.moving) next = { ...state, moving: 'down', pending: 'down', tested: mark(state.tested, 'down') };
      break;
    case 'arrive2':
      if (state.moving === 'up') next = { ...state, floor: 2, moving: null, pending: null, tested: mark(state.tested, 'reach2') };
      break;
    case 'arrive1':
      if (state.moving === 'down') next = { ...state, floor: 1, moving: null, pending: null, tested: mark(state.tested, 'reach1') };
      break;
    case 'ems':
      if (!state.emergency) next = { ...state, emergency: true, armed: false, moving: null, pending: state.moving ?? state.pending, interruption: state.interruption ?? 'emergency', tested: state.moving ? mark(state.tested, 'emergency') : state.tested };
      break;
    case 'clear-ems':
      if (state.emergency) next = { ...state, emergency: false };
      break;
    case 'trip':
      if (state.powered && !state.overload) next = { ...state, overload: true, armed: false, moving: null, pending: state.moving ?? state.pending, interruption: state.interruption ?? 'overload', tested: state.moving ? mark(state.tested, 'overload') : state.tested };
      break;
    case 'reset-overload':
      if (state.overload) next = { ...state, overload: false };
      break;
    case 'power-toggle':
      next = state.powered
        ? { ...state, powered: false, armed: false, moving: null, pending: state.moving ?? state.pending, interruption: state.interruption ?? 'power', tested: state.moving ? mark(state.tested, 'power-loss') : state.tested }
        : { ...state, powered: true, armed: false };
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
      break;
  }
  return outputs(next);
}
