import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appendTheoryResult } from '../theory/records';
import { motorTheoryQuestions } from '../theory/questions';
import { LearningAgent } from './LearningAgent';

beforeEach(() => window.localStorage.clear());
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('AI 學習助教', () => {
  it('安排練習並在完成後自動檢查下一步', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ choiceIndex: 0, guidance: '先完成 8 題，再查看錯題。' }), { status: 200 })));
    const openTheory = vi.fn();
    const view = render(<LearningAgent storage={window.localStorage} endpoint="https://example.workers.dev/agent/plan" onOpenTheory={openTheory} />);
    fireEvent.click(screen.getByRole('button', { name: '開始 AI 學習助教' }));
    await waitFor(() => expect(screen.getByText('先完成 8 題，再查看錯題。')).toBeTruthy());
    expect(screen.getByRole('button', { name: '匯出助教歷程 CSV' })).toHaveProperty('disabled', false);
    expect(screen.getByRole('listitem').textContent).toContain('Gemini');
    fireEvent.click(screen.getByRole('button', { name: '開始這項練習' }));
    expect(openTheory).toHaveBeenCalledOnce();
    view.unmount();

    appendTheoryResult(window.localStorage, {
      source: '007003A13', startedAt: 1, completedAt: 2,
      answers: motorTheoryQuestions.map((question) => question.answer), score: 8, total: 8,
    });
    render(<LearningAgent storage={window.localStorage} endpoint="https://example.workers.dev/agent/plan" onOpenTheory={openTheory} />);
    await waitFor(() => expect(screen.getByText(/本輪已完成/)).toBeTruthy());
    expect(screen.getByRole('heading', { name: '助教練習歷程' })).toBeTruthy();
  });
});
