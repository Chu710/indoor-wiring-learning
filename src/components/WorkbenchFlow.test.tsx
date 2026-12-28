import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import App from '../App';
import { practicalQuestions } from '../practical/questions';
import { loadQuestionDraft } from '../practical/session';
import { PracticalExercise } from './PracticalExercise';

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '#practical');
});
afterEach(cleanup);

const click = (text: string) => fireEvent.click(screen.getByText(text));
const connect = (...pins: string[]) => pins.forEach(id => fireEvent.click(screen.getByLabelText(id)));
const second = practicalQuestions[1].id;
const draft = () => loadQuestionDraft(window.localStorage, second)?.wires;

it('returns to the selected question and shows the other draft after reloading', () => {
  const view = render(<App />);
  connect('supply.A', 'nfb.L1');
  click('第四題｜自動交替');
  expect(window.location.hash).toBe('#practical/4');
  view.unmount();
  render(<App />);
  expect(screen.getByText('第四題｜自動交替').closest('button')?.getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText('第二題｜馬達正反轉').closest('button')?.textContent).toContain('已接 1 條');
  click('第二題｜馬達正反轉');
  expect(screen.getByText('1 條線')).toBeTruthy();
});

it('restores deleted and cleared wires, invalidates checks, and discards redo on a new edit', () => {
  render(<PracticalExercise questionId={second} />);
  connect('supply.A', 'nfb.L1', 'supply.B', 'nfb.L2');
  const original = draft();
  click('刪除選取的電線');
  expect(draft()).toHaveLength(1);
  click('復原');
  expect(draft()).toEqual(original);
  click('清除全部電線');
  expect(draft()).toEqual([]);
  click('檢查接線');
  click('復原');
  expect(screen.queryByText('定位端子')).toBeNull();
  expect(draft()).toEqual(original);
  click('重做');
  expect(draft()).toEqual([]);
  click('復原');
  connect('nfb.T1', 'pf-a.L');
  expect((screen.getByText('重做') as HTMLButtonElement).disabled).toBe(true);
  expect(draft()).toHaveLength(3);
});

it('locates shorted terminals inside the expanded workbench and lets the user review more issues', () => {
  const { container } = render(<PracticalExercise questionId={second} />);
  click('放大接線區');
  const canvas = screen.getByLabelText('接線畫布');
  Object.defineProperties(canvas, { clientWidth: { value: 750 }, clientHeight: { value: 500 } });
  connect('nfb.T1', 'nfb.T2');
  click('檢查接線');
  expect(container.querySelector('.workspace-expanded .wire-feedback.danger')).toBeTruthy();
  for (const id of ['nfb.T1', 'nfb.T2']) expect(screen.getByLabelText(id).hasAttribute('data-issue')).toBe(true);
  click('定位端子');
  expect(screen.getByLabelText('目前縮放比例').textContent).toBe('175%');
  click('下一項');
  expect(container.querySelector('.wire-feedback')?.textContent).toContain('第 2 /');
  click('上一項');
  click('復原');
  expect(container.querySelector('[data-issue]')).toBeNull();
});

it('cancels a pending terminal without closing the workbench or adding a wire', () => {
  render(<PracticalExercise questionId={second} />);
  click('放大接線區');
  connect('nfb.T1');
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.getByText('縮回畫面')).toBeTruthy();
  connect('nfb.T2');
  click('取消起點');
  expect(draft()).toEqual([]);
});

it('keeps control and lighting edits separate and clears stale scoped feedback on redo', () => {
  const { container } = render(<PracticalExercise questionId={practicalQuestions[4].id} />);
  const scope = (value: string) => fireEvent.change(screen.getByLabelText('練習'), {target: {value}});
  connect('panel-main.T', 'light.N');
  scope('控制箱');
  expect((screen.getByText('復原') as HTMLButtonElement).disabled).toBe(true);
  scope('電燈分路');
  click('復原');
  click('檢查接線');
  expect(container.querySelector('.wire-feedback')).toBeTruthy();
  click('重做');
  expect(container.querySelector('.wire-feedback')).toBeNull();
  scope('全部配線');
  expect(screen.getByText('1 條線')).toBeTruthy();
});
