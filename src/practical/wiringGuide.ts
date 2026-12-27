import { getConnectedNets } from './graph';
import type { WiringQuestion, Wire } from './types';

export function sequence(q: WiringQuestion): Wire[] {
  return q.referenceNets.flatMap(net => net.slice(1).map((to, i): Wire => ({
    // Keep lighting and socket branches independent when switching views.
    from: to === 'light-breaker.L' || to === 'light.N' ? net[0] : net[i],
    to, id: 'demo-' + to, createdAt: 0,
    color: net.includes('earth.PE') ? 'green' : net.includes('light.N') ? 'white' : 'red',
  })));
}

export function wiringGuide(question: WiringQuestion, wires: Wire[]) {
  const expected = new Map(question.referenceNets.flatMap(net => net.map(id => [id, net] as const)));
  const conflict = wires.find(({ from, to, color }) => {
    const net = expected.get(from);
    return !net || net !== expected.get(to) || net.includes('earth.PE') !== (color === 'green');
  });
  const groups = new Map(getConnectedNets(question, wires).flatMap(group =>
    [...group].map(id => [id, group] as const)));
  const steps = sequence(question);
  // Another valid connection order can already link the two suggested terminals.
  const missing = steps.filter(({ from, to }) => groups.get(from) !== groups.get(to));
  return { conflict, next: conflict ? undefined : missing[0], total: steps.length, done: steps.length - missing.length };
}
