import { getConnectedNets } from './graph';
import type { Diagnostic, PracticalQuestion, Wire, WiringQuestion } from './types';

function functionalRule(question: WiringQuestion, net: string[]) {
  if (!('functionalRules' in question)) return null;
  const rules = (question as PracticalQuestion).functionalRules ?? [];
  return rules.find((rule) => net.some((terminal) => rule.terminals.includes(terminal))) ?? null;
}

export function validatePracticalWiring(question: WiringQuestion, wires: Wire[], referenceNets = question.referenceNets): Diagnostic[] {
  const nets = getConnectedNets(question, wires);
  const group = new Map([...nets.flatMap((net, index) => [...net].map((id): [string, number] => [id, index]))]);
  // Even in a single stage a bridge into a different net is a wiring error.
  const expected = new Map(question.referenceNets.flatMap((net, index) => net.map((id): [string, number] => [id, index])));
  const earthPins = new Set(question.referenceNets.find((net) => net.includes('earth.PE')) ?? ['earth.PE']);
  const result: Diagnostic[] = [];

  for (const [a, b] of question.dangerPairs) {
    if (!group.has(a) || group.get(a) !== group.get(b)) continue;
    if (question.id === 'b11-q7-power-transfer' && (
      (a.startsWith('supply.') && b.startsWith('standby.')) || (a.startsWith('nfb.') && b.startsWith('nfb2.'))
    )) {
      result.push({ kind: 'danger', message: '常用與備用電源誤接在一起，禁止通電', area: '兩路電源',
        terminals: [a,b], guidance: '請對照附圖（二）移除兩路電源進線之間的跨接，核對 MC1 和 MC2 的電源側與負載側。' });
      continue;
    }
    if (question.id === 'b11-q7-power-transfer' && /\.NC(21|22)$/.test(b)) {
      result.push({ kind: 'danger', message: '電源切換互鎖被旁路，禁止通電', area: '電氣互鎖',
        terminals: [a,b], guidance: '請對照附圖（二）核對 MC1、MC2 與 X 的常閉接點，移除跨接線。' });
      continue;
    }
    const overloadBypass = /^(thry\.|mc\.A2$|fuse-b\.T$)/.test(a) || /^(thry\.|mc\.A2$|fuse-b\.T$)/.test(b);
    result.push({
      kind: 'danger',
      message: overloadBypass ? '過載保護被旁路，禁止通電' : earthPins.has(a) || earthPins.has(b) ? '保護接地誤接帶電端，禁止通電' : '電源兩側短接，禁止通電',
      terminals: [a, b], area: overloadBypass ? '積熱電驛保護' : '電源與接地',
      guidance: overloadBypass ? 'MC 線圈回路必須串接積熱電驛常閉接點，不可直接跨回電源。' : '檢查電源兩側與保護接地是否被接在同一個節點。',
    });
  }

  for (const wire of wires) {
    if (wire.from === wire.to || !expected.has(wire.from) || !expected.has(wire.to)) {
      result.push({ kind: 'structure', message: '接線包含未使用或無效的端子', area: '接線端子',
        terminals: [wire.from, wire.to], guidance: '請移除這條線，並對照本題電路圖核對端子。' });
      continue;
    }
    const fromEarth = earthPins.has(wire.from);
    const toEarth = earthPins.has(wire.to);
    if (wire.color !== 'green' && fromEarth && toEarth) result.push({ kind: 'danger', message: '保護接地線請使用綠色', terminals: [wire.from, wire.to], area: '保護接地', guidance: '這個練習以綠色代表保護接地；請重新選線色並連接接地端子。' });
    if (wire.color === 'green' && !(fromEarth && toEarth)) result.push({ kind: 'danger', message: '綠色僅用於保護接地', terminals: [wire.from, wire.to], area: '線色', guidance: '請將非接地迴路改用紅、白或黑線；綠線只連接保護接地端子。' });
  }

  for (const net of nets) {
    const expectedGroups = new Set([...net].map((id) => expected.get(id)).filter((id) => id !== undefined));
    if (expectedGroups.size > 1 && !result.some((item) => item.kind === 'danger' && item.terminals.every((id) => net.has(id)))) {
      result.push({ kind: 'structure', message: '不同電氣節點被接在一起', terminals: [...net], area: '接線端子', guidance: '檢查這條線是否跨接到另一組迴路。' });
    }
  }

  for (const net of referenceNets) {
    if (net.every((id) => group.get(id) === group.get(net[0]))) continue;
    const rule = functionalRule(question, net);
    const legacyControl = net.some((id) => /^(mcf|mcr|stop|forward|reverse|thry)\./.test(id));
    result.push({
      kind: rule || legacyControl ? 'function' : 'structure',
      message: rule?.message ?? (legacyControl ? '控制迴路尚未完整' : '必要接線尚未完成'),
      terminals: net,
      area: rule?.area ?? (legacyControl ? '正反轉控制' : '電源或負載'),
      guidance: rule?.guidance ?? `檢查 ${net[0]} 附近的端子與分支。`,
    });
  }

  const priority = { danger: 0, structure: 1, function: 2 };
  return result.sort((a, b) => priority[a.kind] - priority[b.kind]);
}
