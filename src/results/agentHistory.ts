import { agentHistoryKey } from './agentSessionKey';
import type { AgentOutcome, AgentSession } from './agent';

export interface AgentHistoryEvent {
  id: string;
  completedAt: number;
  action: 'planned' | 'started' | 'ended';
  round: number;
  title: string;
  source: AgentSession['source'] | null;
  outcome: AgentOutcome | null;
}

export function loadAgentHistory(storage: Storage): AgentHistoryEvent[] {
  try {
    const value: unknown = JSON.parse(storage.getItem(agentHistoryKey) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is AgentHistoryEvent =>
      item && typeof item === 'object' && typeof item.id === 'string'
      && Number.isFinite(item.completedAt) && item.completedAt >= 0 && item.completedAt <= 8.64e15
      && ['planned', 'started', 'ended'].includes(item.action)
      && Number.isInteger(item.round) && item.round >= 1 && typeof item.title === 'string'
      && (item.source === null || ['gemini', 'rules'].includes(item.source))
      && (item.outcome === null || ['unchanged', 'needs-work', 'completed'].includes(item.outcome)));
  } catch { return []; }
}

export function appendAgentHistory(storage: Storage, event: Omit<AgentHistoryEvent, 'id' | 'completedAt'>): AgentHistoryEvent[] {
  const next = [...loadAgentHistory(storage), {
    ...event, id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, completedAt: Date.now(),
  }];
  try { storage.setItem(agentHistoryKey, JSON.stringify(next)); } catch { /* browser storage may be unavailable */ }
  return next;
}
