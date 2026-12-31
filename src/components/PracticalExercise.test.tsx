import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { draftKey, loadQuestionDraft, loadQuestionRecords } from '../practical/session';
import type { PracticalQuestionId } from '../practical/types';
import { PracticalExercise } from './PracticalExercise';
import { PracticalQuestionNav } from './PracticalQuestionNav';
import { useState } from 'react';

afterEach(cleanup);
beforeEach(() => window.localStorage.clear());

function Harness() {
  const [questionId, setQuestionId] = useState<PracticalQuestionId>('b11-q2-internal-wireway-v5');
  return <>
    <PracticalQuestionNav value={questionId} onChange={setQuestionId} />
    <PracticalExercise key={questionId} questionId={questionId} />
  </>;
}

describe('多題術科練習', () => {
  it('檢查未完成接線會保存錯誤位置供後續推薦', () => {
    render(<PracticalExercise questionId="b11-q2-internal-wireway-v5" />);
    fireEvent.click(screen.getByRole('button', { name: 'nfb.T1' }));
    fireEvent.click(screen.getByRole('button', { name: 'nfb.T2' }));
    fireEvent.click(screen.getByRole('button', { name: '檢查圖面接線' }));
    const draft = loadQuestionDraft(window.localStorage, 'b11-q2-internal-wireway-v5');
    expect(draft?.checkCount).toBe(1);
    expect(draft?.errorEvents?.length).toBeGreaterThan(0);
    expect(draft?.errorEvents?.[0].terminals.length).toBeGreaterThan(0);
  });

  it('空白工作區檢查不會形成個人弱點紀錄', () => {
    render(<PracticalExercise questionId="b11-q2-internal-wireway-v5" />);
    fireEvent.click(screen.getByRole('button', { name: '檢查圖面接線' }));
    expect(loadQuestionDraft(window.localStorage, 'b11-q2-internal-wireway-v5')?.errorEvents).toEqual([]);
  });

  it('恢復草稿時只顯示已練習時間，不把離開網站的時間算進去', () => {
    const questionId = 'b11-q1-liquid-level';
    window.localStorage.setItem(draftKey(questionId), JSON.stringify({
      questionId, startedAt: Date.now() - 7 * 24 * 60 * 60 * 1000,
      elapsedSeconds: 42, wires: [], positions: {}, checkCount: 0,
      errorCounts: { danger: 0, structure: 0, function: 0 }, hintCount: 0,
    }));
    render(<PracticalExercise questionId={questionId} />);
    expect(screen.getByText('00:42')).toBeTruthy();
  });

  it('反覆切換三次仍分別保留兩題的接線與起始時間', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'supply.B' }));
    fireEvent.click(screen.getByRole('button', { name: 'nfb.L2' }));
    const q2StartedAt = loadQuestionDraft(window.localStorage, 'b11-q2-internal-wireway-v5')?.startedAt;

    fireEvent.click(screen.getByRole('button', { name: '第一題｜液位控制' }));
    fireEvent.click(screen.getByRole('button', { name: 'supply.A' }));
    fireEvent.click(screen.getByRole('button', { name: 'nfb.L1' }));
    const q1StartedAt = loadQuestionDraft(window.localStorage, 'b11-q1-liquid-level')?.startedAt;
    expect(q1StartedAt).toBeTypeOf('number');
    expect(q2StartedAt).toBeTypeOf('number');

    for (let index = 0; index < 3; index += 1) {
      fireEvent.click(screen.getByRole('button', { name: '第二題｜馬達正反轉' }));
      expect(screen.getByText('1 條線')).toBeTruthy();
      expect(screen.getAllByText(/單相 220V 電源.*B.*無熔絲開關 NFB.*L2/).length).toBeGreaterThan(0);
      fireEvent.click(screen.getByRole('button', { name: '第一題｜液位控制' }));
      expect(screen.getByText('1 條線')).toBeTruthy();
      expect(screen.getAllByText(/單相 220V 電源.*A.*無熔絲開關 NFB.*L1/).length).toBeGreaterThan(0);
    }
    expect(loadQuestionDraft(window.localStorage, 'b11-q1-liquid-level')?.startedAt).toBe(q1StartedAt);
    expect(loadQuestionDraft(window.localStorage, 'b11-q2-internal-wireway-v5')?.startedAt).toBe(q2StartedAt);
  });

  it('遇到損壞或題號不符的草稿會警告並從空白開始', () => {
    window.localStorage.setItem(draftKey('b11-q1-liquid-level'), '{broken');
    render(<PracticalExercise questionId="b11-q1-liquid-level" />);
    expect(screen.getByText('0 條線')).toBeTruthy();
    expect(screen.getByText(/草稿內容損壞或題號不符/)).toBeTruthy();
  });

  it('完成第一題接線後可測試手動、自動、缺水警報與過載復歸', () => {
    render(<PracticalExercise questionId="b11-q1-liquid-level" />);
    fireEvent.click(screen.getByRole('button', { name: '載入圖面參考接線（測試用）' }));
    fireEvent.click(screen.getByRole('button', { name: '檢查圖面接線' }));
    expect(screen.getByText('與內建圖面接線一致')).toBeTruthy();

    for (const name of ['PB1 啟動', 'PB2 停止', 'PB1 啟動', '過載跳脫', '積熱電驛復歸', '自動模式', '水槽低水位', '水槽高水位', '水槽低水位', '給水源缺水', 'PB3 警報停止']) {
      fireEvent.click(screen.getByRole('button', { name }));
    }
    expect(screen.getByText('圖面練習完成')).toBeTruthy();
    expect(loadQuestionRecords(window.localStorage, 'b11-q1-liquid-level')).toHaveLength(1);
    expect(loadQuestionRecords(window.localStorage, 'b11-q2-internal-wireway-v5')).toHaveLength(0);
  }, 15_000);

  it('可切換第三題並完成啟停、過載警報、消音與復歸', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: '第三題｜故障警報' }));
    expect(screen.getByText(/B11 第三題｜電動機故障警報控制/)).toBeTruthy();
    expect(screen.getByText((_, element) => element?.tagName === 'SUMMARY' && element.textContent === '查看官方 B11 第三題電路圖')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '載入圖面參考接線（測試用）' }));
    fireEvent.click(screen.getByRole('button', { name: '檢查圖面接線' }));
    expect(screen.getByText('與內建圖面接線一致')).toBeTruthy();
    for (const name of ['PB1 啟動', 'PB2 停止', 'PB1 啟動', '過載跳脫', 'PB3 警報停止', '積熱電驛復歸']) {
      fireEvent.click(screen.getByRole('button', { name }));
    }
    expect(screen.getByText('圖面練習完成')).toBeTruthy();
    expect(loadQuestionRecords(window.localStorage, 'b11-q3-motor-fault-alarm')).toHaveLength(1);
  }, 15_000);

  it('可完成第四題兩部馬達交替、停止、兩只過載及成果紀錄', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: '第四題｜自動交替' }));
    expect(screen.getByRole('img', { name: '第四題官方屋內線路與電機控制裝置工作圖' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '載入教學參考接線（測試用）' }));
    fireEvent.click(screen.getByRole('button', { name: '檢查教學接線' }));
    expect(screen.getByText('與內建教學接線一致')).toBeTruthy();
    for (const name of ['PB1 啟動', '經過一段時間', '經過一段時間', 'PB2 停止', 'PB1 啟動', 'M1 過載', 'TH-RY1 復歸', 'PB1 啟動', '經過一段時間', 'M2 過載', 'TH-RY2 復歸', '分電盤通電', '三路開關 1', '三路開關 2', '測試專用插座']) {
      fireEvent.click(screen.getByRole('button', { name }));
    }
    expect(screen.getByText('教學練習完成')).toBeTruthy();
    expect(loadQuestionRecords(window.localStorage, 'b11-q4-alternating-motors')).toHaveLength(1);
  }, 15_000);

  it('可完成第五題升降、限位、故障復歸與成果紀錄', () => {
    render(<PracticalExercise questionId="b11-q5-elevator" />);
    expect(screen.getByRole('img', { name: '第五題官方屋內線路與電機控制裝置工作圖' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'PB3 啟動／復歸' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '載入教學參考接線（測試用）' }));
    fireEvent.click(screen.getByRole('button', { name: '檢查教學接線' }));
    expect(screen.getByText('與內建教學接線一致')).toBeTruthy();
    for (const name of [
      'PB3 啟動／復歸', 'PB1 上升', '觸發二樓限位 LS2', 'PB2 下降', '觸發一樓限位 LS1',
      'PB1 上升', '按下緊急停止 EMS', '釋放 EMS', 'PB3 啟動／復歸',
      '模擬過載', '積熱電驛復歸', 'PB3 啟動／復歸',
      '模擬斷電', '恢復控制電源', 'PB3 啟動／復歸',
      '分電盤通電', '三路開關 1', '三路開關 2', '測試專用插座',
    ]) fireEvent.click(screen.getByRole('button', { name }));
    expect(screen.getByText('教學練習完成')).toBeTruthy();
    expect(loadQuestionRecords(window.localStorage, 'b11-q5-elevator')).toHaveLength(1);
  }, 15_000);

  it('可完成第六題近接開關交替啟停、過載與成果紀錄', () => {
    render(<PracticalExercise questionId="b11-q6-proximity-alternating" />);
    expect(screen.getByRole('img', { name: '第六題官方屋內線路與電機控制裝置工作圖' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '觸發近接開關 PC' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '載入教學參考接線（測試用）' }));
    fireEvent.click(screen.getByRole('button', { name: '檢查教學接線' }));
    expect(screen.getByText('與內建教學接線一致')).toBeTruthy();
    for (const name of [
      'COS 切換至 ON', '觸發近接開關 PC', '觸發近接開關 PC', '觸發近接開關 PC',
      'COS 切換至 OFF', 'COS 切換至 ON', '觸發近接開關 PC',
      '模擬積熱電驛跳脫', '積熱電驛復歸',
      '分電盤通電', '三路開關 1', '三路開關 2', '測試專用插座',
    ]) fireEvent.click(screen.getByRole('button', { name }));
    expect(screen.getByText('教學練習完成')).toBeTruthy();
    expect(loadQuestionRecords(window.localStorage, 'b11-q6-proximity-alternating')).toHaveLength(1);
  }, 15_000);
  it('第七題須依序完成供電、停電切換、復電和屋內分路，並只記錄一次', () => {
    render(<PracticalExercise questionId="b11-q7-power-transfer" />);
    expect(screen.getByRole('img', { name: '第七題官方器具位置圖' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '合上 NFB1' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '載入教學參考接線（測試用）' }));
    fireEvent.click(screen.getByRole('button', { name: '檢查教學接線' }));
    expect(screen.getByText('與內建教學接線一致')).toBeTruthy();
    for (const name of [
      '合上 NFB1', '合上 NFB2', '模擬延時到時',
      '模擬常用停電', '模擬延時到時', '恢復常用電源', '模擬延時到時',
      '三路開關 1', '三路開關 2', '測試專用插座',
    ]) fireEvent.click(screen.getByRole('button', { name }));
    expect(screen.getByText('教學練習完成')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '測試專用插座' }));
    expect(loadQuestionRecords(window.localStorage, 'b11-q7-power-transfer')).toHaveLength(1);
  }, 20_000);
});
