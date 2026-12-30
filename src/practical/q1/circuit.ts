import { validatePracticalWiring } from '../validate';
import type { PracticalQuestion, Wire } from '../types';
import { nextLiquidLevelState, type LiquidLevelAction, type LiquidLevelState } from './simulate';

function deenergized(state: LiquidLevelState): LiquidLevelState {
  return {
    ...state,
    contactor: false,
    motor: false,
    lamps: { green: true, red: false, yellow: state.overloaded },
  };
}

export function nextWiredLiquidLevelState(state: LiquidLevelState, action: LiquidLevelAction, question: PracticalQuestion, wires: Wire[]): LiquidLevelState {
  if (validatePracticalWiring(question, wires).length) return deenergized(state);
  return nextLiquidLevelState(state, action);
}
