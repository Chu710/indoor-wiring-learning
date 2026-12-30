import { describe, expect, it } from 'vitest';
import { practicalQuestions } from './questions';
import { validatePracticalWiring } from './validate';
import { sequence, wiringGuide } from './wiringGuide';
import type { Wire } from './types';

for (const q of practicalQuestions) describe('B11-' + q.number, () => {
  const reference = sequence(q);
  const extra = (from: string, to: string): Wire => ({ id: 'extra', from, to, createdAt: 0, color: 'red' });
  const nets = q.referenceNets;
  const validate = (wires: Wire[]) => validatePracticalWiring(q, wires);
  it('accepts equivalent wiring regardless of order, direction and branching', () => {
    const alternate = nets.flatMap(net => net.slice(1).map(from => ({
      ...extra(from, net[0]), id: from, color: net.includes('earth.PE') ? 'green' as const : 'black' as const,
    }))).reverse();
    expect(validate(reference)).toEqual([]);
    expect(validate(alternate)).toEqual([]);
    expect(wiringGuide(q, alternate)).toMatchObject({ conflict: undefined, next: undefined });
    expect(new Set(reference.map(w => w.id)).size).toBe(reference.length);
  });
  it('checks each stage in isolation and rejects a bridge outside its scope', () => {
    for (const stage of q.segments) {
      const required = stage.netIndexes.map(i => nets[i]);
      const terminals = new Set(required.flat());
      const partial = reference.filter(w => terminals.has(w.from) && terminals.has(w.to));
      const outside = nets.find(net => !terminals.has(net[0]))!;
      const bridge = extra(required[0][0], outside[0]);
      expect(validatePracticalWiring(q, partial, required), stage.id).toEqual([]);
      expect(validatePracticalWiring(q, partial.slice(1), required), stage.id).not.toEqual([]);
      expect(validatePracticalWiring(q, [...partial, bridge], required), stage.id).not.toEqual([]);
    }
  });
  it('checks every required connection and covers all nets in stages', () => {
    const stages = new Set(q.segments.flatMap(s => s.netIndexes));
    expect([...stages].sort((a,b) => a-b)).toEqual(nets.map((_,i) => i));
    for (const wire of reference) {
      const missing = reference.filter(w => w !== wire);
      expect(validate(missing).some(d => d.terminals.includes(wire.to)), wire.id).toBe(true);
      expect(wiringGuide(q, missing).next?.to).toBe(wire.to);
    }
  });
  it('rejects shorts, wrong colors, invalid extra connections and unused pins', () => {
    const danger = (from: string, to: string) => expect(validate([extra(from,to)])[0]?.kind).toBe('danger');
    danger('nfb.T1', 'nfb.T2');
    danger('earth.PE', 'nfb.T1');
    if (q.number >= 4) danger('panel-main.T', 'panel-main.TN');
    for (const [a,b] of q.dangerPairs) expect(validate([extra(a,b)])[0]?.kind).toBe('danger');
    const wrong = reference.map(w => w.color === 'green' ? { ...w, color: 'black' as const } : w);
    expect(validate(wrong)[0]?.kind).toBe('danger');
    const unused = q.parts.flatMap(p => p.terminals).find(t => !nets.flat().includes(t.id));
    if (unused) expect(validate([...reference, extra(unused.id, nets[0][0])])).not.toEqual([]);
    expect(validate([...reference, extra(nets[0][0], nets[1][0])])).not.toEqual([]);
    expect(validate([...reference, extra(nets[0][0], 'missing.pin')])).not.toEqual([]);
  });
});
