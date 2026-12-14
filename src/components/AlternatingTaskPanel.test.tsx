import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { b11Question4 } from '../practical/q4/question';
import { initialAlternatingState, nextAlternatingState } from '../practical/q4/simulate';
import { AlternatingTaskPanel } from './AlternatingTaskPanel';

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('第四題自動計時', () => {
  it('運轉五秒後自動切換，停止時不再觸發切換', () => {
    vi.useFakeTimers();
    const onAction = vi.fn();
    const props = {
      diagnostics: [], checked: true, segmentChecked: false, hintLevel: 0,
      state: nextAlternatingState(initialAlternatingState, 'start'),
      color: 'red' as const, answerVisible: false, segment: b11Question4.segments[0],
      segmentNumber: 1, segmentCount: 6, segmentComplete: false,
      onColor: vi.fn(), onCheck: vi.fn(), onCheckSegment: vi.fn(), onNextSegment: vi.fn(),
      onHint: vi.fn(), onShowAnswer: vi.fn(), onReset: vi.fn(), onClear: vi.fn(),
      onLoadReference: vi.fn(), onAction,
    };
    const view = render(<AlternatingTaskPanel {...props} />);
    expect(screen.getByText(/自動切換倒數：5 秒/)).toBeTruthy();
    act(() => { vi.advanceTimersByTime(4000); });
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByText(/自動切換倒數：1 秒/)).toBeTruthy();
    act(() => { vi.advanceTimersByTime(1000); });
    expect(onAction).toHaveBeenCalledWith('tick');
    view.rerender(<AlternatingTaskPanel {...props} state={initialAlternatingState} />);
    act(() => { vi.advanceTimersByTime(10000); });
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
