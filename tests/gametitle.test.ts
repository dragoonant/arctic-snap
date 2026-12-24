import { describe, expect, it } from 'vitest';
import { numberWord, titleFor } from '../src/ui/gametitle';

describe('the counting title', () => {
  it('starts at Watch Zero and counts wins in words', () => {
    expect(titleFor(0)).toBe('Watch Zero');
    expect(titleFor(1)).toBe('Watch One');
    expect(titleFor(2)).toBe('Watch Two');
    expect(titleFor(13)).toBe('Watch Thirteen');
    expect(titleFor(20)).toBe('Watch Twenty');
    expect(titleFor(47)).toBe('Watch Forty-Seven');
  });
  it('falls back to figures past ninety-nine', () => {
    expect(numberWord(99)).toBe('Ninety-Nine');
    expect(numberWord(100)).toBe('100');
  });
});
