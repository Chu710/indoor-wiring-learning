import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { practicalQuestions } from '../practical/questions';
import { validatePracticalWiring } from '../practical/validate';
import { sequence, wiringGuide } from '../practical/wiringGuide';
import type { Wire } from '../practical/types';
import { PracticalExercise } from './PracticalExercise';
import { splitWiring } from './WiringModes';

afterEach(() => { cleanup(); localStorage.clear(); });

it.each(practicalQuestions)('guides every scope to a valid result for question $number', question => {
  const { control, lighting, embedded } = splitWiring(question);
  for (const area of [control, lighting, question]) {
    const wires: Wire[] = [];
    for (const step of sequence(area)) {
      expect(wiringGuide(area, wires).next).toEqual(step);
      wires.push(step);
    }
    expect(wiringGuide(area, wires).conflict).toBeUndefined();
    expect(wiringGuide(area, wires).next).toBeUndefined();
    expect(validatePracticalWiring(area, wires)).toEqual([]);
  }
  if (embedded) {
    expect(validatePracticalWiring(question, [...sequence(control), ...sequence(lighting)])).toEqual([]);
    expect(sequence(question)).toEqual(expect.arrayContaining(sequence(lighting)));
  }
});

it('skips equivalent branches and stops at a wrong connection or color', () => {
  const q = practicalQuestions[0];
  const wires = sequence(q);
  wires[3] = { ...wires[3], from: wires[2].from };
  expect(wiringGuide(q, wires).next).toBeUndefined();
  expect(wiringGuide(q, wires).conflict).toBeUndefined();
  for (const wire of [{ ...wires[0], to:'supply.B' }, { ...wires[0], color:'green' as const }]) {
    expect(wiringGuide(q, [wire])).toMatchObject({ conflict:wire, next:undefined });
  }
});

it('shows a paused preview, prevents mistakes, advances, and keeps wires when exiting', () => {
  const {container} = render(<PracticalExercise questionId={practicalQuestions[1].id} />);
  fireEvent.click(screen.getByText('看第一條示範'));
  expect(screen.getByText('示範已暫停')).toBeTruthy();
  fireEvent.click(screen.getByText('換我跟著接'));
  const count = () => container.querySelectorAll('.visible-wire').length;
  expect(count()).toBe(0);
  fireEvent.click(screen.getByText('預覽走線'));
  expect(container.querySelector('.guide-preview')).toBeTruthy();
  fireEvent.click(screen.getByLabelText('supply.A'));
  fireEvent.click(screen.getByLabelText('supply.B'));
  expect(count()).toBe(0);
  expect(screen.getByText(/這個端子還用不到/)).toBeTruthy();
  fireEvent.click(screen.getByLabelText('nfb.L1'));
  expect(count()).toBe(1);
  expect(container.querySelector('.guide-preview')).toBeNull();
  expect(screen.getByLabelText('supply.B').getAttribute('data-guide')).toBe('1');
  for (const button of container.querySelectorAll('.guide-pin')) fireEvent.click(button);
  expect(count()).toBe(2);
  fireEvent.click(screen.getByText('結束引導'));
  expect(count()).toBe(2);
  expect(container.querySelector('[data-guide]')).toBeNull();
});

it('can start practice in the demonstrated lighting scope and fix a wrong wire', () => {
  const {container} = render(<PracticalExercise questionId={practicalQuestions[4].id} />);
  fireEvent.change(screen.getByLabelText('示範'), {target:{value:'電燈分路'}});
  fireEvent.click(screen.getByText('換我跟著接'));
  expect(screen.queryByLabelText('socket.L')).toBeNull();
  fireEvent.click(screen.getByText('結束引導'));
  for (const id of ['panel-main.T', 'light.N']) fireEvent.click(screen.getByLabelText(id));
  fireEvent.click(screen.getByText('跟著接線'));
  expect(container.querySelectorAll('[data-guide="!"]')).toHaveLength(2);
  fireEvent.click(screen.getByText('移除這條線'));
  expect(screen.getByLabelText('panel-main.T').getAttribute('data-guide')).toBe('1');
  for (const _step of sequence(splitWiring(practicalQuestions[4]).lighting)) {
    for (const button of container.querySelectorAll('.guide-pin')) fireEvent.click(button);
  }
  fireEvent.click(screen.getByText('檢查接線'));
  expect(screen.getByText('本區接線正確')).toBeTruthy();
  expect(container.querySelectorAll('.guide-pin')).toHaveLength(0);
});
