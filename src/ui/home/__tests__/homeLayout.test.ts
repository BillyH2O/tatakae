import { nextHomeLayout, parseHomeLayout } from '../types';

describe('home layout variants', () => {
  it('parses stored values', () => {
    expect(parseHomeLayout('1')).toBe('1');
    expect(parseHomeLayout('4')).toBe('3');
    expect(parseHomeLayout(null)).toBe('2');
    expect(parseHomeLayout('nope')).toBe('2');
  });

  it('cycles through three layouts', () => {
    expect(nextHomeLayout('1')).toBe('2');
    expect(nextHomeLayout('2')).toBe('3');
    expect(nextHomeLayout('3')).toBe('1');
    expect(parseHomeLayout('4')).toBe('3');
  });
});
