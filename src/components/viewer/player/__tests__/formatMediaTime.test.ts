import { describe, expect, it } from 'vitest';
import { formatMediaTime } from '@/components/viewer/player/formatMediaTime';

describe('formatMediaTime', () => {
  it('formats seconds as m:ss and h:mm:ss', () => {
    expect(formatMediaTime(0)).toBe('0:00');
    expect(formatMediaTime(5)).toBe('0:05');
    expect(formatMediaTime(65.9)).toBe('1:05');
    expect(formatMediaTime(3599)).toBe('59:59');
    expect(formatMediaTime(3600)).toBe('1:00:00');
    expect(formatMediaTime(3665)).toBe('1:01:05');
  });

  it('returns 0:00 for NaN, Infinity, or negative numbers', () => {
    expect(formatMediaTime(Number.NaN)).toBe('0:00');
    expect(formatMediaTime(Number.POSITIVE_INFINITY)).toBe('0:00');
    expect(formatMediaTime(Number.NEGATIVE_INFINITY)).toBe('0:00');
    expect(formatMediaTime(-12)).toBe('0:00');
  });
});
