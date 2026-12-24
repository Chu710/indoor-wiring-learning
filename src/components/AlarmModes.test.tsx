import { cleanup, fireEvent, render, screen, act } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AlarmModes, lighting, sequence, restoreLighting } from './AlarmModes';
import { b11Question3 } from '../practical/q3/question';
import { validatePracticalWiring } from '../practical/validate';

afterEach(() => { cleanup(); vi.useRealTimers(); });
it('plays both sections and preserves manual lighting practice', () => {
  expect(validatePracticalWiring(lighting, sequence(lighting))).toEqual([]);
  vi.useFakeTimers();
  const {container} = render(<AlarmModes question={b11Question3}>控制箱練習</AlarmModes>);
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
  expect(screen.getByText('控制箱練習')).toBeTruthy();
});
it('recovers saved lighting wires and rejects invalid or duplicate terminals', () => {
  const wires = sequence(lighting);
  expect(restoreLighting(JSON.stringify([...wires,wires[0],{...wires[0],to:'unknown.pin'}]))).toEqual(wires);
  expect(restoreLighting('broken')).toEqual([]);
});
it('persists lighting practice across remount and supports undo', () => {
  const data = new Map<string,string>();
  vi.stubGlobal('localStorage', {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v)});
  const mount = () => render(<AlarmModes question={b11Question3}>控制箱練習</AlarmModes>);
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


