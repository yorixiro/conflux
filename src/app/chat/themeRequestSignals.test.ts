import { describe, expect, it } from 'vitest';
import { isRecentThemeToolInvocation } from './themeRequestSignals';

describe('themeRequestSignals', () => {
  it('treats active stable theme tool results as recent theme activity', () => {
    expect(isRecentThemeToolInvocation({
      kind: 'applyThemeCoordinates',
      status: 'preview'
    } as never)).toBe(true);

    expect(isRecentThemeToolInvocation({
      kind: 'applyThemeCoordinates',
      status: 'rolled_back'
    } as never)).toBe(false);
  });
});
