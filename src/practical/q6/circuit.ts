import { getConnectedNets } from '../graph';
import { validatePracticalWiring } from '../validate';
import type { PracticalQuestion, Wire } from '../types';
import { nextProximityState, type ProximityAction, type ProximityState } from './simulate';

export function nextWiredProximityState(state: ProximityState, action: ProximityAction, question: PracticalQuestion, wires: Wire[]): ProximityState {
  const group = new Map<string, number>();
  getConnectedNets(question, wires).forEach((net, index) => net.forEach((pin) => group.set(pin, index)));
  const complete = question.referenceNets.every((net) => net.every((pin) => group.get(pin) === group.get(net[0])));
  if (!complete || validatePracticalWiring(question, wires).length) return state;
  return nextProximityState(state, action);
}
