import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { partVisualHeight } from '../b11/partGeometry';
import { cabinetGeometry, separateDevices } from '../practical/cabinetLayout';
import { practicalQuestions } from '../practical/questions';
import { sequence } from '../practical/wiringGuide';
import { positionedQuestion } from './PracticalExercise';
import { splitWiring } from './WiringModes';
import { Workspace } from './Workspace';

afterEach(cleanup);

it('keeps a saved relay off TB5 without changing the draft or unrelated placements', () => {
  const base = practicalQuestions.find(q => q.number === 2)!;
  const draft = positionedQuestion(base, { thry:{x:540,y:390}, nfb:{x:64,y:124} });
  const display = separateDevices(draft, positionedQuestion(base));
  expect(display.parts.find(p => p.id === 'thry')).toMatchObject({x:380,y:380});
  expect(display.parts.find(p => p.id === 'nfb')).toMatchObject({x:64,y:124});
  expect(draft.parts.find(p => p.id === 'thry')).toMatchObject({x:540,y:390});
});

it.each(practicalQuestions)('renders the matching cabinet and wires for every view of question $number', base => {
  const positions = Object.fromEntries(base.parts.map(({id,x,y}) => [id,{x,y}]));
  const q = positionedQuestion(base, positions);
  expect(q).toEqual(positionedQuestion(base));
  expect(positionedQuestion(base, {nfb:{ x:400,y:401 }}).parts.find(p => p.id === 'nfb')).toMatchObject({x:400,y:401});
  const { control, lighting } = splitWiring(q);
  const add = vi.fn();
  for (const area of [q, control, lighting]) {
    const layout = cabinetGeometry(area);
    const wires = sequence(area);
    const view = render(<Workspace question={area} wires={wires} color="red"
      onAddWire={add} onRemoveWire={vi.fn()} onMovePart={vi.fn()} />);
    const scene = view.container.querySelector('.cabinet-scene')!;
    expect(scene.textContent).toContain(area === lighting ? '電燈分路' : '第 ' + q.number + ' 題');
    expect(view.container.querySelectorAll('.visible-wire')).toHaveLength(wires.length);
    expect(view.container.querySelectorAll('[data-fixed-wireway]')).toHaveLength(layout.vertical.length + layout.horizontal.length);
    for (const p of area.parts) {
      expect(p.x).toBeGreaterThanOrEqual(13);
      expect(p.x+121).toBeLessThanOrEqual(1380);
      expect(p.y+partVisualHeight(p)).toBeLessThanOrEqual(layout.height);
      for (const other of area.parts) {
        if (p === other || Math.abs(p.x-other.x) >= 134) continue;
        expect(p.y >= other.y+partVisualHeight(other) || other.y >= p.y+partVisualHeight(p), p.id+' / '+other.id).toBe(true);
      }
    }
    if (area === q) {
      view.rerender(<Workspace question={area} wires={[]} color="red" onAddWire={add} onRemoveWire={vi.fn()} onMovePart={vi.fn()} />);
      for (const pin of [wires[0].from,wires[0].to]) fireEvent.click(view.getByLabelText(pin));
      expect(add).toHaveBeenCalledWith(wires[0].from,wires[0].to,'red');
    }
    view.unmount();
  }
});

it.each(practicalQuestions.filter(q => q.number !== 2))('uses the drawn conduit in both directions on question $number', base => {
  const q = positionedQuestion(base);
  const {pipes} = cabinetGeometry(q);
  if (q.number === 7) {
    expect([...pipes.keys()].sort()).toEqual(['light','socket','switch-a','switch-b']);
    expect(pipes.get('socket')?.metal).toBe(true);
  } else {
    expect([...pipes.values()].filter(p => p.metal && p.id.startsWith('motor'))).toHaveLength(q.number === 4 ? 2 : 1);
  }
  const wires = sequence(q);
  for (const reverse of [false,true]) {
    const drawn = reverse ? wires.map(w => ({...w,from:w.to,to:w.from})) : wires;
    const view = render(<Workspace demo question={q} wires={drawn} color="red"
      onAddWire={vi.fn()} onRemoveWire={vi.fn()} onMovePart={vi.fn()} />);
    const paths = view.container.querySelectorAll('.visible-wire');
    for (const pipe of pipes.values()) {
      expect(view.container.querySelector('[data-outlet="'+pipe.id+'"]')?.getAttribute('transform')).toBe('translate('+pipe.x+' 0)');
      const leads = drawn.map((w,i) => ({...w,i})).filter(w => w.from.startsWith(pipe.id+'.') !== w.to.startsWith(pipe.id+'.'));
      expect(leads.length).toBeGreaterThan(0);
      for (const lead of leads) {
        const points = paths[lead.i].getAttribute('d')!.split(/M | L /).slice(1).map(s => s.split(' ').map(Number));
        expect(points.some(([x,y],i) => i > 0 && x === points[i-1][0] && Math.abs(x-pipe.x) <= 6
          && Math.min(y,points[i-1][1]) < 915 && Math.max(y,points[i-1][1]) >= pipe.top), lead.id).toBe(true);
      }
    }
    view.unmount();
  }
});
