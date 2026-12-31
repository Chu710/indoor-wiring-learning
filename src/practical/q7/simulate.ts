export type TransferAction = 'nfb1' | 'nfb2' | 'normal-outage' | 'backup-outage'
  | 'tick' | 'finish-delay' | 'switch-a' | 'switch-b' | 'check-socket';
export const requiredTransferChecks = ['normal', 'lost', 'backup', 'restored', 'returned', 'switch-a', 'switch-b', 'check-socket'] as const;
type Check = typeof requiredTransferChecks[number];
type Source = 'normal' | 'backup' | null;
export interface TransferState {
  normalAvailable: boolean;
  backupAvailable: boolean;
  nfb1: boolean;
  nfb2: boolean;
  active: Source;
  pending: Source;
  remaining: number;
  switchA: boolean;
  switchB: boolean;
  tested: Check[];
}

// Five seconds is a simulation setting, not a prescribed exam time.
const delay = 5;
export const initialTransferState: TransferState = {
  normalAvailable: true, backupAvailable: true, nfb1: false, nfb2: false,
  active: null, pending: null, remaining: 0, switchA: false, switchB: false, tested: [],
};

export function transferOutputs(s: TransferState) {
  const powered = s.active !== null;
  return {
    w1: s.normalAvailable && s.nfb1, w2: s.backupAvailable && s.nfb2, red: powered,
    mc1: s.active === 'normal', mc2: s.active === 'backup',
    light: powered && s.switchA === s.switchB, pilots: powered && s.switchA !== s.switchB,
    socket: powered,
  };
}

export function nextTransferState(state: TransferState, action: TransferAction): TransferState {
  const s = { ...state };
  const mark = (check: Check) => {
    if (!s.tested.includes(check)) s.tested = [...s.tested, check];
  };
  switch (action) {
    case 'nfb1': s.nfb1 = !s.nfb1; break;
    case 'nfb2': s.nfb2 = !s.nfb2; break;
    case 'normal-outage': s.normalAvailable = !s.normalAvailable; break;
    case 'backup-outage': s.backupAvailable = !s.backupAvailable; break;
    case 'tick':
    case 'finish-delay':
      if (!s.pending) return state;
      if (action === 'tick' && --s.remaining > 0) return s;
      s.active = s.pending;
      s.pending = null;
      s.remaining = 0;
      break;
    case 'switch-a':
    case 'switch-b':
    case 'check-socket':
      if (!s.active) return state;
      if (action === 'switch-a') s.switchA = !s.switchA;
      if (action === 'switch-b') s.switchB = !s.switchB;
      if (s.tested.includes('returned') && s.active === 'normal') mark(action);
      return s;
    default: return state;
  }

  // An exclusive output models the interlock. Drop the old contactor before
  // timing a new target. Changes to the unused supply leave its timer alone.
  const { w1, w2 } = transferOutputs(s);
  const target = w1 ? 'normal' : w2 ? 'backup' : null;
  if (s.active !== target) s.active = null;
  const pending = s.active ? null : target;
  if (s.pending !== pending) s.remaining = pending ? delay : 0;
  s.pending = pending;

  if (s.active === 'normal' && w2) {
    mark('normal');
    if (s.tested.includes('restored')) mark('returned');
  }
  if (action === 'normal-outage' && !w1 && w2 && state.active === 'normal') mark('lost');
  if (s.active === 'backup' && !s.normalAvailable && s.tested.includes('lost')) mark('backup');
  if (action === 'normal-outage' && w1 && state.active === 'backup' && s.tested.includes('backup')) mark('restored');
  return s;
}
