import { describe, expect, it, vi } from 'vitest';
import { CHAT_THEME_PALETTE_SELECTOR, reconcileChatThemeVariables, scopeLegacyChatRootRules } from './chatThemePalette';

describe('chat theme isolation', () => {
  it('targets only explicitly active chat shell', () => {
    expect(CHAT_THEME_PALETTE_SELECTOR).toContain('[data-conflux-chat-theme="active"]');
    expect(CHAT_THEME_PALETTE_SELECTOR).not.toContain(':root');
  });

  it('moves colors into chat scope and removes old root overrides', () => {
    const chat = { setProperty: vi.fn(), removeProperty: vi.fn() };
    const root = { setProperty: vi.fn(), removeProperty: vi.fn() };
    reconcileChatThemeVariables(
      { '--bg': '#faf7f5', '--accent': '#b0838c' },
      { '--bg': '#fff', '--obsolete': 'red' },
      chat,
      root
    );
    expect(chat.setProperty).toHaveBeenCalledWith('--bg', '#faf7f5');
    expect(chat.setProperty).toHaveBeenCalledWith('--accent', '#b0838c');
    expect(chat.removeProperty).toHaveBeenCalledWith('--obsolete');
    expect(root.setProperty).not.toHaveBeenCalled();
    expect(root.removeProperty).toHaveBeenCalledWith('--bg');
    expect(root.removeProperty).toHaveBeenCalledWith('--obsolete');
  });
});

describe('legacy chat theme root rules', () => {
  it('merges legacy root targets into the active chat shell', () => {
    expect(scopeLegacyChatRootRules(':root, html, body, .app-shell { --bg: pink; }'))
      .toBe(`${CHAT_THEME_PALETTE_SELECTOR} {\n--bg: pink;\n}`);
  });

  it('preserves nested media rules, keyframes and complex selectors', () => {
    const css = '@media (max-width: 640px) { :root { --bg: pink; } }\n'
      + '@keyframes drift { from { opacity: 0; } to { opacity: 1; } }\n'
      + ':is(.bubble, .tool-event) { color: blue; }';
    const result = scopeLegacyChatRootRules(css);
    expect(result).toContain(`${CHAT_THEME_PALETTE_SELECTOR} {\n--bg: pink;`);
    expect(result).toContain('@media (max-width: 640px)');
    expect(result).toContain('@keyframes drift');
    expect(result).toContain(':is(.bubble, .tool-event)');
    expect(scopeLegacyChatRootRules(result)).toBe(result);
  });

  it('keeps unchanged complex CSS and falls back for unsupported syntax', () => {
    const css = 'body[data-theme="dark"] .bubble { color: white; }';
    expect(scopeLegacyChatRootRules(css)).toBe(css);
    const imported = '@import url("skin.css");';
    expect(scopeLegacyChatRootRules(imported)).toBe(imported);
  });
});
