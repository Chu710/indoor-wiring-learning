export type MotorAction = 'forward' | 'reverse' | 'release' | 'stop' | 'trip' | 'reset' | 'interlock';
export const motorChecks = [
  ['forward','正轉'], ['interlock','運轉中測試互鎖'], ['stop','運轉中停止'],
  ['reverse','反轉'], ['trip','運轉中過載跳脫'], ['reset','復歸後保持停止'],
] as const;
export interface MotorState {
  direction: 'stopped' | 'forward' | 'reverse';
  overloaded: boolean;
  mcf: boolean;
  mcr: boolean;
  lamps: { forward: boolean; reverse: boolean; stopped: boolean };
  buzzer: boolean;
  tested: MotorAction[];
}

export const initialMotorState: MotorState = {
  direction: 'stopped', overloaded: false, mcf: false, mcr: false,
  lamps: { forward: false, reverse: false, stopped: false }, buzzer: false, tested: [],
};
