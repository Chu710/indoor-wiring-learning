import type { Part, PracticalQuestion, WiringQuestion } from './types';
import { partVisualHeight } from '../b11/partGeometry';
import { q2HorizontalWireways, q2VerticalWireways } from '../b11/wireway';

// Each row has four positions in the cabinet and four on the door.
const columns = [70, 230, 390, 550, 760, 920, 1080, 1240];
const rows = [96, 274, 552, 746];
const slots = [43, 203, 363, 523, 679, 733, 893, 1053, 1213, 1366];
const layouts: Partial<Record<PracticalQuestion['number'], string[][]>> = {
  1: [
    ['supply','nfb','fuse-a','fuse-b', 'buzzer','lamp-y','lamp-r','lamp-g'],
    ['mc','thry','level','relay-x', 'pb3','pb2','pb1','cos'],
    ['tb9','tb1','tb6','tb4'],
    ['earth'],
  ],
  4: [
    ['supply','nfb','fuse-a','fuse-b', 'buzzer','lamp-r','lamp-g'],
    ['mc1','mc2','thry1','thry2', 'pb1','pb2'],
    ['relay-x','tr1','tr2','earth', 'panel-main','socket-breaker','light-breaker','panel-earth'],
    ['tb6','tb4','tb7','tb1'],
  ],
  5: [
    ['supply','nfb','fuse-a','fuse-b', 'lamp-up','lamp-down'],
    ['mcf','mcr','thry','relay-x', 'pb1','pb2','pb3','ems'],
    ['u-kr','d-kr','earth','','panel-main','socket-breaker','light-breaker','panel-earth'],
    ['tb8','tb1','','','tb4','tb7'],
  ],
  7: [
    ['supply','nfb','standby','nfb2', 'lamp-w1','lamp-r','lamp-w2','tb3'],
    ['mc1','mc2','tr1','tr2', 'panel-main','socket-breaker','light-breaker','panel-earth'],
    ['df1','df2','df3','df4','box','emt'],
    ['relay-x','earth','','tb2'],
  ],
  6: [
    ['supply','nfb','fuse-a','fuse-b', 'buzzer','lamp-r','lamp-g'],
    ['mc','thry','x1','x2', 'cos'],
    ['earth','tb5','','','panel-main','socket-breaker','light-breaker','panel-earth'],
    ['tb6','tb1','tb4','','tb2','tb3'],
  ],
};

// Outside loads and their conduit centre lines, in drawing coordinates.
const outlets: Partial<Record<PracticalQuestion['number'], Record<string, number>>> = {
  1: { motor:203, 'source-electrodes':523, 'tank-electrodes':893 },
  3: { motor:203 },
  4: { motor1:123, motor2:443, socket:813, 'switch-a':973, 'switch-b':1133, light:1293 },
  5: { motor:123, ls1:283, ls2:443, socket:813, 'switch-a':973, 'switch-b':1133, light:1293 },
  7: { 'switch-a':203, light:523, 'switch-b':893, socket:1213 },
  6: { motor:123, pc:443, socket:813, 'switch-a':973, 'switch-b':1133, light:1293 },
};

export function cabinetPosition(number: PracticalQuestion['number'], part: Part) {
  if (number === 2 && part.id === 'earth') return { ...part, x:380 };
  const grid = layouts[number];
  if (!grid) return part;
  const pipe = outlets[number]?.[part.id];
  if (pipe !== undefined) return { ...part, x:pipe - 53, y:1020 };
  const row = grid.findIndex(items => items.includes(part.id));
  if (row < 0) return part;
  return { ...part, x:columns[grid[row].indexOf(part.id)], y:rows[row] };
}

// Resolve collisions on the display copy only. A restored slot may itself be occupied.
export function separateDevices(question: PracticalQuestion, defaults: PracticalQuestion) {
  const parts = [...question.parts];
  const slots = new Map(defaults.parts.map(p => [p.id, p]));
  let changed: boolean;
  do {
    changed = false;
    for (const [index, part] of parts.entries()) {
      const slot = slots.get(part.id);
      if (!slot || (part.x === slot.x && part.y === slot.y)) continue;
      const blocked = parts.some(other => other !== part && Math.abs(other.x - part.x) < 134
        && part.y < other.y + partVisualHeight(other) && other.y < part.y + partVisualHeight(part));
      if (blocked) {
        parts[index] = { ...part, x:slot.x, y:slot.y };
        changed = true;
      }
    }
  } while (changed);
  return { ...question, parts };
}

export function lightingPositions(parts: Part[]) {
  const left = ['panel-main','light-breaker', ...parts.filter(p => p.kind === 'terminal-block').map(p => p.id)];
  const right = ['switch-a','switch-b','light'];
  return parts.map(part => {
    const group = left.includes(part.id) ? left : right;
    const offset = group === right ? 4 : 0;
    return { ...part, x:columns[offset + group.indexOf(part.id)], y:106 };
  });
}

export interface Outlet {
  id: string;
  x: number;
  top: number;
  metal: boolean;
}

export function cabinetGeometry(question: WiringQuestion) {
  const number = question.id === 'b11-q2-internal-wireway-v5' ? 2
    : 'number' in question ? (question as PracticalQuestion).number : undefined;
  const compact = question.id === 'light-study';
  const horizontal = compact ? [80, 285] : number === 2 ? q2HorizontalWireways
    : number === 3 ? [257, 681, 837] : [236, 530, 728, 896];
  const pipes = new Map<string, Outlet>();
  if (number) for (const part of question.parts) {
    const fixedX = outlets[number]?.[part.id];
    if (fixedX === undefined || part.y < 930) continue;
    const x = number === 3 && part.x === 177 ? fixedX : part.x + 53;
    pipes.set(part.id, { id:part.id, x, top:part.y, metal:part.kind === 'motor' || part.kind === 'socket' });
  }
  return {
    number, compact, pipes, horizontal,
    vertical: number === 2 ? q2VerticalWireways : slots,
    height: compact ? 338 : 1250,
    bottom: compact ? 322 : 906,
    rails: compact ? [171] : number === 2 ? [150,365,585,770] :
      number === 3 ? [172,390,556,760] : [155,374,620,802],
  };
}
export type CabinetGeometry = ReturnType<typeof cabinetGeometry>;
