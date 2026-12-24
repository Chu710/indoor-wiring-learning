import { PracticalExercise } from './PracticalExercise';
import { practicalQuestions } from '../practical/questions';
import { cleanup, fireEvent, render, screen, act } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { WiringModes, splitWiring, sequence, restoreLighting } from './WiringModes';
import { b11Question3 } from '../practical/q3/question';
import { validatePracticalWiring } from '../practical/validate';

const { lighting } = splitWiring(b11Question3);
const practiceProps = {wires: [], onAddWire: vi.fn(), onRemoveWire: vi.fn()};

afterEach(() => { cleanup(); vi.useRealTimers(); });
it('plays both sections and preserves manual lighting practice', () => {
  expect(validatePracticalWiring(lighting, sequence(lighting))).toEqual([]);
  vi.useFakeTimers();
  const {container} = render(<WiringModes {...practiceProps} question={b11Question3}>控制箱練習</WiringModes>);
  const choose = (name:string,value:string) => fireEvent.change(screen.getByLabelText(name), {target:{value}});
  choose('練習','電燈分路');
  expect(screen.queryByText('控制箱練習')).toBeNull();
  for(const pin of ['panel-main.T','light-breaker.L']) fireEvent.click(screen.getByLabelText(pin));
  const count = () => container.querySelectorAll('.visible-wire').length;
  expect(count()).toBe(1);
  choose('示範','全部配線');
  fireEvent.click(screen.getByText('暫停'));
  act(() => vi.advanceTimersByTime(2500));
  expect(count()).toBe(1);
  fireEvent.click(screen.getByText('繼續'));
  for(let i=0;i<sequence(b11Question3).length+1;i++) act(() => vi.advanceTimersByTime(1250));
  expect(screen.getByLabelText('light.L')).toBeTruthy();
  expect(count()).toBe(2);
  fireEvent.click(screen.getByText('回到練習'));
  expect(count()).toBe(1);
  expect(screen.queryByText('控制箱練習')).toBeNull();
});
it('recovers saved lighting wires and rejects invalid or duplicate terminals', () => {
  const wires = sequence(lighting);
  expect(restoreLighting(JSON.stringify([...wires,wires[0],{...wires[0],to:'unknown.pin'}]), lighting)).toEqual(wires);
  expect(restoreLighting('broken', lighting)).toEqual([]);
});
it('persists lighting practice across remount and supports undo', () => {
  const data = new Map<string,string>();
  vi.stubGlobal('localStorage', {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v)});
  const mount = () => render(<WiringModes {...practiceProps} question={b11Question3}>控制箱練習</WiringModes>);
  const open = () => fireEvent.change(screen.getByLabelText('練習'), {target:{value:'電燈分路'}});
  let view = mount(); open();
  for(const pin of ['panel-main.T','light-breaker.L']) fireEvent.click(screen.getByLabelText(pin));
  view.unmount(); view = mount(); open();
  expect(view.container.querySelectorAll('.visible-wire').length).toBe(1);
  fireEvent.click(screen.getByText('復原上一條'));
  expect(view.container.querySelectorAll('.visible-wire').length).toBe(0);
  view.unmount(); view = mount(); open();
  expect(view.container.querySelectorAll('.visible-wire').length).toBe(0);
  vi.unstubAllGlobals();
});



it('keeps the correct branch terminal blocks in each exercise', () => {
  for (const question of practicalQuestions) {
    const { control, lighting, embedded } = splitWiring(question);
    expect(embedded).toBe(question.number >= 4);
    expect(validatePracticalWiring(control, sequence(control))).toEqual([]);
    expect(validatePracticalWiring(lighting, sequence(lighting))).toEqual([]);
    if (question.number === 5) expect(lighting.referenceNets).toContainEqual(['switch-a.1','tb4.1','tb7.1','switch-b.1']);
    if (question.number === 6) expect(lighting.referenceNets).toContainEqual(['switch-a.1','tb2.1','tb3.1','switch-b.1']);
  }
});

it('keeps a fifth-question lighting wire in the full exercise draft', () => {
  const question = practicalQuestions.find(item => item.number === 5)!;
  const view = render(<PracticalExercise questionId={question.id} />);
  const choose = (value: string) => fireEvent.change(screen.getByLabelText('練習'), { target: { value } });
  choose('電燈分路');
  expect(screen.queryByLabelText('socket.L')).toBeNull();
  expect(screen.getByLabelText('tb4.1')).toBeTruthy();
  for (const pin of ['panel-main.T', 'light-breaker.L']) fireEvent.click(screen.getByLabelText(pin));
  choose('控制箱');
  expect(screen.queryByLabelText('light-breaker.L')).toBeNull();
  choose('全部配線');
  expect(screen.getByLabelText('socket.L')).toBeTruthy();
  expect(view.container.querySelectorAll('.visible-wire').length).toBe(1);
});
