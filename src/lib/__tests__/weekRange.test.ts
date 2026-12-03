import { describe, expect, it } from 'vitest';
import { formatWeekRangeBounds, parseWeekRangeBounds } from '@/lib/weekRange';

describe('weekRange', () => {
  describe('parseWeekRangeBounds', () => {
    it('returns empty bounds for missing or invalid strings', () => {
      expect(parseWeekRangeBounds(undefined)).toEqual({ from: '', to: '' });
      expect(parseWeekRangeBounds('')).toEqual({ from: '', to: '' });
      expect(parseWeekRangeBounds('   ')).toEqual({ from: '', to: '' });
      expect(parseWeekRangeBounds('Week 0')).toEqual({ from: '', to: '' });
      expect(parseWeekRangeBounds('Module 1-3')).toEqual({ from: '', to: '' });
    });

    it('parses single week labels case-insensitively', () => {
      expect(parseWeekRangeBounds('Week 1')).toEqual({ from: '1', to: '' });
      expect(parseWeekRangeBounds('  weeks 12  ')).toEqual({ from: '12', to: '' });
    });

    it('parses week ranges with hyphen or en-dash', () => {
      expect(parseWeekRangeBounds('Week 1-4')).toEqual({ from: '1', to: '4' });
      expect(parseWeekRangeBounds('Weeks 2 – 5')).toEqual({ from: '2', to: '5' });
    });
  });

  describe('formatWeekRangeBounds', () => {
    it('returns undefined when from is missing or invalid', () => {
      expect(formatWeekRangeBounds('', '')).toBeUndefined();
      expect(formatWeekRangeBounds('   ', '3')).toBeUndefined();
      expect(formatWeekRangeBounds('0', '3')).toBeUndefined();
      expect(formatWeekRangeBounds('abc', '3')).toBeUndefined();
      expect(formatWeekRangeBounds('-2', '3')).toBeUndefined();
    });

    it('formats a single week when to is empty, invalid, or equal to from', () => {
      expect(formatWeekRangeBounds('3', '')).toBe('Week 3');
      expect(formatWeekRangeBounds(' 4 ', 'abc')).toBe('Week 4');
      expect(formatWeekRangeBounds('4', '0')).toBe('Week 4');
      expect(formatWeekRangeBounds('5', '5')).toBe('Week 5');
    });

    it('formats a week range when from and to are valid distinct positive integers', () => {
      expect(formatWeekRangeBounds('1', '4')).toBe('Week 1-4');
      expect(formatWeekRangeBounds(' 2 ', ' 10 ')).toBe('Week 2-10');
    });
  });
});
