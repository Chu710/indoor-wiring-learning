type Point = { x: number; y: number };
import type { CabinetGeometry } from '../practical/cabinetLayout';

// These are usable internal ducts. The cabinet frame itself is deliberately
// absent so a connection can never take a distracting trip around the border.
export const verticalWirewayCenters = [65, 205, 365, 530, 755, 935, 1005, 1185, 1360] as const;
export const horizontalWirewayCenters = [240, 370, 650] as const;
// 第二題依左右兩片箱體與中央端子台配置固定線槽。
export const q2VerticalWireways = [36, 190, 348, 505, 690, 790, 950, 1130, 1350] as const;
export const q2HorizontalWireways = [280, 630, 890] as const;

const laneOffsets = [0, 3, -3, 6, -6] as const;

function nearest(value: number, candidates: readonly number[]): number {
  return candidates.reduce((best, candidate) => Math.abs(candidate - value) < Math.abs(best - value) ? candidate : best);
}

function terminalSideWireway(terminalX: number, partX: number, centers: readonly number[]): number {
  const isRightSide = terminalX - partX > 50;
  const candidates = centers.filter((center) => isRightSide ? center >= terminalX : center <= terminalX);
  return nearest(terminalX, candidates.length ? candidates : centers);
}

/** Route a visible lead into the gutter beside each device, then across a wireway. */
export function routeThroughWireway(a: Point, b: Point, fromPart: Point, toPart: Point, lane: number, vertical: readonly number[] = verticalWirewayCenters, horizontal: readonly number[] = horizontalWirewayCenters): Point[] {
  const laneOffset = laneOffsets[lane % laneOffsets.length];
  const fromX = terminalSideWireway(a.x, fromPart.x, vertical) + laneOffset;
  const toX = terminalSideWireway(b.x, toPart.x, vertical) + laneOffset;
  if (fromX === toX) {
    if (a.y === b.y) return [a, { x: fromX, y: a.y }, b];
    return [a, { x: fromX, y: a.y }, { x: toX, y: b.y }, b];
  }
  const midpointY = (a.y + b.y) / 2;
  const crossesTallTerminalStrip = vertical === q2VerticalWireways && [540, 820].some(x => Math.min(fromX, toX) < x && Math.max(fromX, toX) > x);
  const busY = (crossesTallTerminalStrip ? 890 : nearest(midpointY, horizontal)) + laneOffset;
  return [a, { x: fromX, y: a.y }, { x: fromX, y: busY }, { x: toX, y: busY }, { x: toX, y: b.y }, b];
}

export function wirewayPath(a: Point, b: Point, fromPart: Point, toPart: Point, lane: number, vertical: readonly number[] = verticalWirewayCenters, horizontal: readonly number[] = horizontalWirewayCenters): string {
  return routeThroughWireway(a, b, fromPart, toPart, lane, vertical, horizontal).map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
}

/** Route second-question motor leads through the drawn metal conduit at x=873. */
export function routeQ2MotorThroughConduit(a: Point, b: Point, fromPart: Point, toPart: Point, lane: number, motorAt: 'from' | 'to'): Point[] {
  if (motorAt === 'from') return routeQ2MotorThroughConduit(b, a, toPart, fromPart, lane, 'to').reverse();
  const offset = laneOffsets[lane % laneOffsets.length];
  const fromX = terminalSideWireway(a.x, fromPart.x, q2VerticalWireways) + offset;
  const pipeX = 873 + offset;
  const busY = 890 + offset;
  return [a, { x: fromX, y: a.y }, { x: fromX, y: busY }, { x: pipeX, y: busY }, { x: pipeX, y: b.y }, b];
}

/** Connections between two motor terminals stay inside the motor housing. */
export function routeQ2MotorJumper(a: Point, b: Point): Point[] {
  return a.y === b.y ? [a, b] : [a, { x: a.x, y: b.y }, b];
}

/** Use the same outlet centres for the pipe artwork, previews and completed wires. */
export function cabinetPath(layout: CabinetGeometry, from: string, to: string, a: Point, b: Point, fromPart: Point, toPart: Point, lane: number): string {
  const first = layout.pipes.get(from);
  const last = layout.pipes.get(to);
  if (first && !last) return cabinetPath(layout,to,from,b,a,toPart,fromPart,lane);
  if (!first && !last) return wirewayPath(a,b,fromPart,toPart,lane,layout.vertical,layout.horizontal);
  const offset = laneOffsets[lane % laneOffsets.length];
  const bus = layout.horizontal[layout.horizontal.length-1] + offset;
  const left = (first?.x ?? terminalSideWireway(a.x,fromPart.x,layout.vertical)) + offset;
  const right = (last?.x ?? terminalSideWireway(b.x,toPart.x,layout.vertical)) + offset;
  const points = first === last ? routeQ2MotorJumper(a,b)
    : [a, {x:left,y:a.y}, {x:left,y:bus}, ...(left === right ? [] : [{x:right,y:bus}]), {x:right,y:b.y}, b];
  return points.map(({x,y},i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' ');
}
