import { initialTransferState, nextTransferState, type TransferAction, type TransferState } from './q7/simulate';
import { validatePracticalWiring } from './validate';
import { nextWiredMotorState } from '../b11/circuit';
import { initialMotorState, type MotorAction, type MotorState } from '../b11/simulate';
import { nextWiredLiquidLevelState } from './q1/circuit';
import { initialLiquidLevelState, type LiquidLevelAction, type LiquidLevelState } from './q1/simulate';
import { nextWiredFaultAlarmState } from './q3/circuit';
import { initialFaultAlarmState, type FaultAlarmAction, type FaultAlarmState } from './q3/simulate';
import { nextWiredAlternatingState } from './q4/circuit';
import { initialAlternatingState, type AlternatingAction, type AlternatingState } from './q4/simulate';
import { nextWiredElevatorState } from './q5/circuit';
import { initialElevatorState, type ElevatorAction, type ElevatorState } from './q5/simulate';
import { nextWiredProximityState } from './q6/circuit';
import { initialProximityState, type ProximityAction, type ProximityState } from './q6/simulate';
import type { PracticalQuestion, Wire } from './types';

export type PracticalSimulation =
  | { kind: 'power-transfer'; state: TransferState }
  | { kind: 'liquid-level'; state: LiquidLevelState }
  | { kind: 'reverse-motor'; state: MotorState }
  | { kind: 'fault-alarm'; state: FaultAlarmState }
  | { kind: 'alternating-motors'; state: AlternatingState }
  | { kind: 'elevator'; state: ElevatorState }
  | { kind: 'proximity-alternating'; state: ProximityState };
export type PracticalSimulationAction = LiquidLevelAction | MotorAction | FaultAlarmAction | AlternatingAction | ElevatorAction | ProximityAction | TransferAction;

export function initialPracticalSimulation(question: PracticalQuestion): PracticalSimulation {
  if (question.simulatorKind === 'power-transfer') return { kind: 'power-transfer', state: initialTransferState };
  if (question.simulatorKind === 'liquid-level') return { kind: 'liquid-level', state: initialLiquidLevelState };
  if (question.simulatorKind === 'fault-alarm') return { kind: 'fault-alarm', state: initialFaultAlarmState };
  if (question.simulatorKind === 'alternating-motors') return { kind: 'alternating-motors', state: initialAlternatingState };
  if (question.simulatorKind === 'elevator') return { kind: 'elevator', state: initialElevatorState };
  if (question.simulatorKind === 'proximity-alternating') return { kind: 'proximity-alternating', state: initialProximityState };
  return { kind: 'reverse-motor', state: initialMotorState };
}

export function nextPracticalSimulation(simulation: PracticalSimulation, action: PracticalSimulationAction, question: PracticalQuestion, wires: Wire[]): PracticalSimulation {
  if (simulation.kind === 'power-transfer' && question.simulatorKind === 'power-transfer') {
    if (validatePracticalWiring(question, wires).length) return initialPracticalSimulation(question);
    return { kind: 'power-transfer', state: nextTransferState(simulation.state, action as TransferAction) };
  }
  if (simulation.kind === 'liquid-level' && question.simulatorKind === 'liquid-level') {
    return { kind: 'liquid-level', state: nextWiredLiquidLevelState(simulation.state, action as LiquidLevelAction, question, wires) };
  }
  if (simulation.kind === 'reverse-motor' && question.simulatorKind === 'reverse-motor') {
    return { kind: 'reverse-motor', state: nextWiredMotorState(simulation.state, action as MotorAction, question, wires) };
  }
  if (simulation.kind === 'fault-alarm' && question.simulatorKind === 'fault-alarm') {
    return { kind: 'fault-alarm', state: nextWiredFaultAlarmState(simulation.state, action as FaultAlarmAction, question, wires) };
  }
  if (simulation.kind === 'alternating-motors' && question.simulatorKind === 'alternating-motors') {
    return { kind: 'alternating-motors', state: nextWiredAlternatingState(simulation.state, action as AlternatingAction, question, wires) };
  }
  if (simulation.kind === 'elevator' && question.simulatorKind === 'elevator') {
    return { kind: 'elevator', state: nextWiredElevatorState(simulation.state, action as ElevatorAction, question, wires) };
  }
  if (simulation.kind === 'proximity-alternating' && question.simulatorKind === 'proximity-alternating') {
    return { kind: 'proximity-alternating', state: nextWiredProximityState(simulation.state, action as ProximityAction, question, wires) };
  }
  return initialPracticalSimulation(question);
}
