import { getConnectedNets } from '../graph';
import { validatePracticalWiring } from '../validate';
import type { PracticalQuestion, Wire } from '../types';
import { nextElevatorState, type ElevatorAction, type ElevatorState } from './simulate';

export function nextWiredElevatorState(state: ElevatorState, action: ElevatorAction, question: PracticalQuestion, wires: Wire[]): ElevatorState {
  const group = new Map<string, number>();
  getConnectedNets(question, wires).forEach((net, index) => net.forEach((pin) => group.set(pin, index)));
  const complete = question.referenceNets.every((net) => net.every((pin) => group.get(pin) === group.get(net[0])));
  if (!complete || validatePracticalWiring(question, wires).length) return state;
  return nextElevatorState(state, action);
}
