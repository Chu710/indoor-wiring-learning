import { useState } from 'react';
import type { Wire } from '../practical/types';

interface Timeline {
  past: Wire[][];
  wires: Wire[];
  future: Wire[][];
}

export interface WireControls {
  undo?: () => void;
  redo?: () => void;
  undoLabel: string;
}

const remember = (list: Wire[][], wires: Wire[]) => [...list.slice(-79), wires];

export function useWireHistory(initial: () => Wire[], onEdit: () => void) {
  const [timeline, setTimeline] = useState<Timeline>(() => ({ past: [], wires: initial(), future: [] }));
  const { past, wires, future } = timeline;
  const setWires = (next: Wire[]) => {
    if (next.length === wires.length && next.every((wire, i) => wire === wires[i])) return;
    setTimeline({ past: remember(past, wires), wires: next, future: [] });
    onEdit();
  };
  const resetWires = () => setTimeline({ past: [], wires: [], future: [] });

  // A scoped edit cannot change any wire outside the visible circuit.
  const controls = (visible?: (wire: Wire) => boolean): WireControls => {
    const allowed = (snapshot?: Wire[]) => {
      if (!snapshot || !visible) return snapshot;
      const hidden = wires.filter(w => !visible(w));
      const others = snapshot.filter(w => !visible(w));
      return hidden.length === others.length && hidden.every((w, i) => w === others[i]) ? snapshot : undefined;
    };
    const previous = allowed(past.at(-1));
    const next = allowed(future.at(-1));
    const last = (visible ? wires.filter(visible) : wires).at(-1);
    return {
      undoLabel: !previous && last ? '復原上一條' : '復原',
      undo: previous ? () => {
        setTimeline({ past: past.slice(0, -1), wires: previous, future: remember(future, wires) });
        onEdit();
      } : last ? () => {
        const remaining = wires.filter(w => w !== last);
        // Keep hidden edits intact when removing the last visible wire in a different scope.
        if (past.length || (future.length && !next)) return setWires(remaining);
        // Restored drafts have wires but no edit history.
        setTimeline({ past: [], wires: remaining, future: remember(future, wires) });
        onEdit();
      } : undefined,
      redo: next ? () => {
        setTimeline({ past: remember(past, wires), wires: next, future: future.slice(0, -1) });
        onEdit();
      } : undefined,
    };
  };
  return { wires, setWires, resetWires, controls };
}
