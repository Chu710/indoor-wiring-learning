import { describe, expect, it } from 'vitest';
import { b11Question7 as q } from './question';
import { initialTransferState, nextTransferState, transferOutputs, requiredTransferChecks, type TransferAction } from './simulate';
import { initialPracticalSimulation, nextPracticalSimulation } from '../simulation';
import { sequence } from '../wiringGuide';
import { validatePracticalWiring } from '../validate';
import { splitWiring } from '../../components/WiringModes';

const run = (...actions: TransferAction[]) => actions.reduce(nextTransferState, initialTransferState);
const online = run('nfb1','nfb2','finish-delay');

describe('B11 第七題', () => {
  it('兩白燈先亮，延時後才吸合 MC1，停電與復電均先斷後接', () => {
    let s = run('nfb1','nfb2');
    const act = (action: TransferAction) => { s = nextTransferState(s, action); };
    expect(transferOutputs(s)).toMatchObject({ w1:true, w2:true, red:false, socket:false });
    for (let i = 0; i < 4; i++) act('tick');
    expect(s).toMatchObject({ remaining:1, active:null });
    act('tick');
    expect(s).toEqual(online);
    expect(transferOutputs(s)).toMatchObject({ mc1:true, mc2:false, red:true, light:true, pilots:false });
    act('normal-outage');
    expect(transferOutputs(s)).toMatchObject({ w1:false, w2:true, red:false, mc1:false, mc2:false, light:false, pilots:false });
    act('finish-delay');
    expect(transferOutputs(s)).toMatchObject({ w1:false, w2:true, red:true, mc2:true, socket:true });
    act('check-socket');
    expect(s.tested).not.toContain('check-socket');
    act('normal-outage');
    expect(transferOutputs(s)).toMatchObject({ w1:true, w2:true, red:false, mc1:false, mc2:false, socket:false });
    act('finish-delay');
    expect(s.active).toBe('normal');
    act('switch-a');
    expect(transferOutputs(s)).toMatchObject({ light:false, pilots:true });
    act('switch-b');
    expect(transferOutputs(s)).toMatchObject({ light:true, pilots:false });
    act('check-socket');
    expect(s.tested).toEqual(requiredTransferChecks);
  });
  it('兩路停電會取消待切換，瞬間復電重新計時，不得提前完成', () => {
    const pending = run('nfb1','nfb2','finish-delay','normal-outage','tick');
    const outage = nextTransferState(pending,'backup-outage');
    expect(nextTransferState(outage,'finish-delay')).toMatchObject({ pending:null, remaining:0, active:null });
    expect(nextTransferState(pending,'normal-outage')).toMatchObject({ pending:'normal', remaining:5, active:null });
    expect(nextTransferState(online,'backup-outage').active).toBe('normal');
    expect(run('nfb2','finish-delay','nfb1','finish-delay','check-socket').tested).toEqual(['normal']);
  });
  it('窮舉開關、停復電與計時切換，兩路互斥且備用不得搶供', () => {
    const queue = [initialTransferState];
    const seen = new Set<string>();
    for (const s of queue) {
      const key = JSON.stringify({ ...s, tested: [] });
      if (seen.has(key)) continue;
      seen.add(key);
      const o = transferOutputs(s);
      expect(o.mc1 && o.mc2).toBe(false);
      expect(s.active ?? s.pending).toBe(o.w1 ? 'normal' : o.w2 ? 'backup' : null);
      expect(s.remaining > 0).toBe(!!s.pending);
      if (s.pending) expect(o.red || o.socket || o.light || o.pilots).toBe(false);
      for (const action of ['nfb1','nfb2','normal-outage','backup-outage','tick','finish-delay'] as const)
        queue.push(nextTransferState(s,action));
    }
  });
  it('端子存在、預接線不列入操作，兩個分區各自可以正確接完', () => {
    const pins = q.parts.flatMap(p => p.terminals.map(t => t.id));
    expect(new Set(pins).size).toBe(pins.length);
    for (const pin of [...q.referenceNets,...q.fixedConnections,...q.dangerPairs].flat()) expect(pins).toContain(pin);
    const { control, lighting } = splitWiring(q);
    for (const scope of [control,lighting]) expect(validatePracticalWiring(scope,sequence(scope))).toEqual([]);
    expect(validatePracticalWiring(q,[...sequence(control),...sequence(lighting)])).toEqual([]);
  });
  it('漏接或旁路互鎖時無法通電', () => {
    const correct = sequence(q);
    const bypass = [...correct,{ ...correct[0], from:'mc1.A2', to:'mc2.NC22' }];
    const bridge = [{ ...correct[0], from:'supply.A', to:'standby.B' }];
    expect(validatePracticalWiring(q,bridge)[0]).toMatchObject({ kind:'danger', area:'兩路電源' });
    expect(validatePracticalWiring(q,bypass)[0]).toMatchObject({ kind:'danger', area:'電氣互鎖' });
    for (const wires of [correct.slice(1),bypass,bridge])
      expect(nextPracticalSimulation({ kind:'power-transfer', state:online },'nfb2',q,wires)).toEqual(initialPracticalSimulation(q));
  });
});
