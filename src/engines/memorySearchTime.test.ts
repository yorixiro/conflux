import { describe, expect, it } from 'vitest';
import {
  formatMemoryTimeRange,
  formatMemoryTimestamp,
  isMemoryTimeInRange,
  resolveMemorySearchQuery
} from './memorySearchTime';

const NOW = new Date(2026, 11, 4, 19, 0).getTime();

describe('memorySearchTime', () => {
  it('turns 上个月 into the previous local calendar month without losing topic words', () => {
    const result = resolveMemorySearchQuery('上个月 万事达借记卡 3DS', NOW);

    expect(result.text).toBe('万事达借记卡 3DS');
    expect(result.timeRange).toEqual({
      from: new Date(2026, 10, 1).getTime(),
      to: new Date(2026, 11, 1).getTime(),
      label: '上个月（2026年11月）'
    });
    expect(formatMemoryTimeRange(result.timeRange!)).toContain('2026-11-01 至 2026-11-30');
  });

  it('supports a concrete day and recent rolling days', () => {
    const exact = resolveMemorySearchQuery('2026-11-18 办卡', NOW);
    const recent = resolveMemorySearchQuery('最近7天 前端', NOW);

    expect(exact.text).toBe('办卡');
    expect(exact.timeRange?.from).toBe(new Date(2026, 10, 18).getTime());
    expect(exact.timeRange?.to).toBe(new Date(2026, 10, 19).getTime());
    expect(recent.text).toBe('前端');
    expect(recent.timeRange?.from).toBe(new Date(2026, 10, 28).getTime());
    expect(recent.timeRange?.to).toBe(new Date(2026, 11, 5).getTime());
  });

  it('supports a numeric calendar month without mistaking a full date', () => {
    const result = resolveMemorySearchQuery('2026-11 像素树', NOW);

    expect(result.text).toBe('像素树');
    expect(result.timeRange).toEqual({
      from: new Date(2026, 10, 1).getTime(),
      to: new Date(2026, 11, 1).getTime(),
      label: '2026年11月'
    });
  });

  it('checks chunk overlap and formats exact plus relative time', () => {
    const range = resolveMemorySearchQuery('上个月', NOW).timeRange!;
    const source = new Date(2026, 10, 18, 21, 30).getTime();

    expect(isMemoryTimeInRange(source, source, range)).toBe(true);
    expect(isMemoryTimeInRange(new Date(2026, 11, 2).getTime(), new Date(2026, 11, 2).getTime(), range)).toBe(false);
    expect(formatMemoryTimestamp(source, NOW)).toBe('2026-11-18 21:30（2周前）');
  });
});
