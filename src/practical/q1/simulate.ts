export type WaterLevel = 'low' | 'middle' | 'high';
export type SourceLevel = 'dry' | 'allowed' | 'full';
export type LiquidLevelAction =
  | 'manual' | 'automatic' | 'start' | 'stop' | 'silence'
  | 'tank-low' | 'tank-middle' | 'tank-high'
  | 'source-dry' | 'source-allowed' | 'source-full'
  | 'trip' | 'reset' | 'release';

export interface LiquidLevelState {
  mode: 'manual' | 'automatic';
  tank: WaterLevel;
  source: SourceLevel;
  contactor: boolean;
  motor: boolean;
  alarm: boolean;
  alarmSilenced: boolean;
  overloaded: boolean;
  lamps: { green: boolean; red: boolean; yellow: boolean };
  tested: LiquidLevelAction[];
}

export const initialLiquidLevelState: LiquidLevelState = {
  mode: 'manual', tank: 'middle', source: 'allowed',
  contactor: false, motor: false, alarm: false, alarmSilenced: false,
  overloaded: false, lamps: { green: true, red: false, yellow: false }, tested: [],
};

function withOutputs(state: Omit<LiquidLevelState, 'motor' | 'alarm' | 'lamps'>): LiquidLevelState {
  const contactor = state.overloaded || state.source === 'dry' ? false : state.contactor;
  return {
    ...state,
    contactor,
    motor: contactor,
    alarm: state.source === 'dry' && !state.alarmSilenced,
    lamps: { green: !contactor, red: contactor, yellow: state.overloaded },
  };
}

export const liquidChecks = [
  ['start', '手動按 PB1 啟動'], ['stop', '運轉中按 PB2 停止'],
  ['trip', '再啟動後模擬過載'], ['reset', '積熱電驛復歸'],
  ['automatic', '切到自動模式'], ['tank-low', '水槽低水位自動啟動'],
  ['tank-high', '水槽高水位自動停止'], ['source-dry', '低水位抽水時模擬給水源缺水'],
  ['silence', '按 PB3 消音'],
] as const;

export function nextLiquidLevelState(state: LiquidLevelState, action: LiquidLevelAction): LiquidLevelState {
  let next = { ...state, tested: [...state.tested] };
  switch (action) {
    case 'manual':
      if (state.mode === 'manual') return state;
      next = { ...next, mode: 'manual', contactor: false };
      break;
    case 'automatic':
      if (state.mode === 'automatic') return state;
      next = { ...next, mode: 'automatic', contactor: next.tank === 'low' && next.source !== 'dry' && !next.overloaded };
      break;
    case 'start':
      if (next.mode === 'manual' && next.source !== 'dry' && !next.overloaded) next = { ...next, contactor: true };
      break;
    case 'stop':
      if (state.mode !== 'manual') return state;
      next = { ...next, contactor: false };
      break;
    case 'tank-low':
      next = { ...next, tank: 'low', contactor: next.mode === 'automatic' && next.source !== 'dry' && !next.overloaded ? true : next.contactor };
      break;
    case 'tank-middle':
      next = { ...next, tank: 'middle' };
      break;
    case 'tank-high':
      next = { ...next, tank: 'high', contactor: next.mode === 'automatic' ? false : next.contactor };
      break;
    case 'source-dry':
      if (state.source === 'dry') return state;
      next = { ...next, source: 'dry', contactor: false, alarmSilenced: false };
      break;
    case 'source-allowed':
    case 'source-full': {
      const source = action === 'source-allowed' ? 'allowed' : 'full';
      next = { ...next, source, alarmSilenced: false, contactor: next.mode === 'automatic' && next.tank === 'low' && !next.overloaded ? true : next.contactor };
      break;
    }
    case 'silence':
      if (next.source === 'dry') next = { ...next, alarmSilenced: true };
      break;
    case 'trip':
      next = { ...next, overloaded: true, contactor: false };
      break;
    case 'reset':
      if (!state.overloaded) return state;
      next = { ...next, overloaded: false, contactor: false };
      break;
    case 'release':
      break;
  }
  const derived = withOutputs(next);
  const observed: Partial<Record<LiquidLevelAction, boolean>> = {
    start: !state.motor && derived.motor,
    stop: state.motor && !derived.motor,
    automatic: derived.mode === 'automatic',
    'tank-low': derived.mode === 'automatic' && !state.motor && derived.motor,
    'tank-high': derived.mode === 'automatic' && state.motor && !derived.motor,
    'source-dry': state.mode === 'automatic' && state.motor && !derived.motor && derived.alarm,
    silence: state.tested.includes('source-dry') && state.alarm && !derived.alarm,
    trip: state.motor && !derived.motor && derived.overloaded,
    reset: state.tested.includes('trip') && state.overloaded && !derived.overloaded,
  };
  if (observed[action] && !state.tested.includes(action)) derived.tested.push(action);
  return derived;
}
