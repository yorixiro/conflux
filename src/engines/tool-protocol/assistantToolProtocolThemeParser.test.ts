import { describe, expect, it } from 'vitest';
import { parseThemeToolAction } from './assistantToolProtocolThemeParser';

describe('assistantToolProtocolThemeParser', () => {
  it('keeps direct creative css actions untouched', () => {
    const result = parseThemeToolAction({
      kind: 'patchRawCss',
      css: '.app-shell.chat .bubble.user { background: pink; }'
    }, undefined, 'creative');

    expect(result).toEqual({
      action: {
        kind: 'patchRawCss',
        css: '.app-shell.chat .bubble.user { background: pink; }',
        label: undefined
      }
    });
  });

  it('rejects retired automatic theme actions', () => {
    expect(parseThemeToolAction({ kind: 'applyThemeCoordinates' }, undefined, 'stable')?.action).toBeNull();
    expect(parseThemeToolAction({ kind: 'applySurfaceTokens' }, undefined, 'stable')?.action).toBeNull();
  });

  it('rejects theme actions while theme mode is closed', () => {
    const result = parseThemeToolAction({
      kind: 'patchRawCss',
      css: '.app-shell.chat .bubble.user { background: pink; }'
    }, undefined, 'off');

    expect(result).toEqual({
      action: null,
      issue: '当前没有“换肤”能力。'
    });
  });
});
