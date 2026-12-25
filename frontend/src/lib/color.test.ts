import { describe, expect, it } from 'vitest';
import { readableInk, serviceColor } from './color';

describe('readableInk', () => {
  it('uses dark text on light blocks and white text on dark ones', () => {
    expect(readableInk('#e8b94a')).toBe('#0a0a0a');
    expect(readableInk('#1a3a3a')).toBe('#ffffff');
  });
});

describe('serviceColor', () => {
  it('falls back when the service has no usable color', () => {
    expect(serviceColor('#ff4d8b')).toBe('#ff4d8b');
    expect(serviceColor(null)).toBe(serviceColor('red'));
  });
});
