import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Part } from '../practical/types';
import { DeviceGraphic } from './DeviceGraphic';

const part = (kind: Part['kind'], name: string): Part => ({ id: kind, name, kind, x: 0, y: 0, terminals: [] });

describe('first-question device illustrations', () => {
  it('labels the manual/automatic selector on the device face', () => {
    render(<DeviceGraphic part={part('selector', '手動／自動選擇 COS')} />);
    expect(screen.getByRole('img', { name: /手動／自動選擇/ }).textContent).toContain('手');
    expect(screen.getByRole('img', { name: /手動／自動選擇/ }).textContent).toContain('自');
  });

  it('shows the level controller and electrode markings', () => {
    const { rerender } = render(<DeviceGraphic part={part('level-controller', '液位控制器 61F-G1')} />);
    expect(screen.getByRole('img', { name: /液位控制器/ }).textContent).toContain('61F');

    rerender(<DeviceGraphic part={part('water-system', '水槽電極')} />);
    expect(screen.getByRole('img', { name: /水槽電極/ }).textContent).toContain('E1');
  });
  it('draws a physical contact at every clickable terminal coordinate', () => {
    const breaker: Part = { ...part('breaker', '無熔絲開關'), terminals: [
      { id: 'breaker.L1', partId: 'breaker', label: 'L1', x: 0, y: 52, allowedColors: ['red'] },
      { id: 'breaker.L2', partId: 'breaker', label: 'L2', x: 106, y: 52, allowedColors: ['red'] },
    ] };
    render(<DeviceGraphic part={breaker} />);
    const drawing = screen.getByRole('img', { name: /無熔絲開關/ });
    expect(drawing.querySelector('[data-device-terminal="breaker.L1"] circle')?.getAttribute('cx')).toBe('0');
    expect(drawing.querySelector('[data-device-terminal="breaker.L2"] circle')?.getAttribute('cx')).toBe('106');
  });
});
