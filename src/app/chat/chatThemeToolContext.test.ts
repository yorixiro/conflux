import { describe, expect, it } from 'vitest';
import { createInitialThemeState } from '../../stores/spaceStoreTheme';
import { buildThemeToolContext } from './chatThemeToolContext';

describe('buildThemeToolContext', () => {
  it.each([
    ['off', true],
    ['stable', true],
    ['creative', false]
  ] as const)('skips theme context for mode %s and group enabled %s', (themeToolMode, theme) => {
    const result = buildThemeToolContext({
      activeWorld: 'chat', collectionShelf: 'code', modelTier: 'small',
      themeToolMode, enabledToolGroups: { theme }, themePreviewActive: true,
      currentThemeFrame: createInitialThemeState(),
      messages: [{
        id: 'message', role: 'assistant', content: '', timestamp: 1,
        toolInvocation: {
          id: 'tool', kind: 'editThemeCss', status: 'applied', title: 'CSS', summary: '修改底栏'
        }
      }]
    });

    expect(result.selectorHints).toEqual([]);
    expect(result.toolContext.themeToolMode).toBe('off');
    expect(result.toolContext.themeSnapshot).toBeUndefined();
    expect(result.toolContext.themeFocus).toBeUndefined();
    expect(result.toolContext.recentToolHistory?.kind).toBe('editThemeCss');
  });

  it('carries requested collection bottom selectors into creative context even from chat', () => {
    const result = buildThemeToolContext({
      messages: [{
        id: 'msg-user',
        role: 'user',
        content: '收藏区底栏还是白色，帮我改色',
        timestamp: 1
      }],
      activeWorld: 'chat',
      collectionShelf: 'code',
      themeToolMode: 'creative',
      themePreviewActive: true,
      currentThemeFrame: createInitialThemeState(),
      modelTier: 'small'
    });

    expect(result.toolContext.themeContextMode).toBe('focused');
    expect(result.toolContext.themeSnapshot).toBeDefined();
    expect(result.selectorHints.map((hint) => hint.alias)).toContain('collection-shelf-tabs');
  });
});
