import { getConnectedNets } from '../graph';
import { validatePracticalWiring } from '../validate';
import type { PracticalQuestion, Wire } from '../types';
import { nextAlternatingState, type AlternatingAction, type AlternatingState } from './simulate';

export function nextWiredAlternatingState(state: AlternatingState, action: AlternatingAction, question: PracticalQuestion, wires: Wire[]): AlternatingState {
  const groups = getConnectedNets(question, wires);
  const group = new Map<string, number>();
  groups.forEach((net, index) => net.forEach((pin) => group.set(pin, index)));
  const complete = question.referenceNets.every((net) => net.every((pin) => group.get(pin) === group.get(net[0])));
  if (!complete || validatePracticalWiring(question, wires).length) {
    return { ...state, running: null, lamps: { green: true, red: false }, buzzer: state.overload1 || state.overload2 };
  }
  return nextAlternatingState(state, action);
}
