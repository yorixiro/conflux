import { readSimpleCssRules } from '../engines/themeCssRuleMerge';
import type { ThemeVariables } from '../types/domain';

// Chat theme colors belong to the chat screen, never the application-wide :root.
export const CHAT_THEME_PALETTE_SELECTOR = '.app-shell[data-conflux-chat-theme="active"]';

type VariableWriter = Pick<CSSStyleDeclaration, 'setProperty' | 'removeProperty'>;

export function reconcileChatThemeVariables(
  next: ThemeVariables,
  previous: ThemeVariables,
  chatScope: VariableWriter,
  root: VariableWriter
) {
  const removed = new Set(Object.keys(previous));
  for (const [key, value] of Object.entries(next)) {
    removed.delete(key);
    // Clear inline root overrides left by older versions, preserving system appearance.
    root.removeProperty(key);
    chatScope.setProperty(key, value);
  }
  for (const key of removed) {
    chatScope.removeProperty(key);
    root.removeProperty(key);
  }
}

/**
 * Legacy generated/imported skins may set variables on :root or the whole app.
 * Move plain root rules to the active chat shell only, at render time. Keep the
 * saved CSS unchanged. Complex selectors and unsupported syntax remain compatible
 * until the complete selector-scope migration is verified.
 */
const LEGACY_THEME_ROOTS = new Set([':root', 'html', 'body', 'html body', '.app-shell']);
const GROUP_RULE = /^@(media|supports|container|layer)\b/i;

export function scopeLegacyChatRootRules(cssText: string): string {
  const rules = readSimpleCssRules(cssText);
  if (!rules) return cssText;
  let changed = false;
  const next = rules.map(({ selector, bodyText, rawText }) => {
    if (GROUP_RULE.test(selector)) {
      const nested = scopeLegacyChatRootRules(bodyText);
      if (nested === bodyText) return rawText;
      changed = true;
      return `${selector} {\n${nested}\n}`;
    }
    // Do not split functional selectors or quoted attribute values on commas.
    if (selector.startsWith('@') || /[()[\]"'\\]/.test(selector)) return rawText;
    const selectors = selector.split(',').map(value => value.trim());
    if (!selectors.some(value => LEGACY_THEME_ROOTS.has(value))) return rawText;
    changed = true;
    const scoped = [...new Set(selectors.map(value =>
      LEGACY_THEME_ROOTS.has(value) ? CHAT_THEME_PALETTE_SELECTOR : value
    ))];
    return `${scoped.join(', ')} {\n${bodyText}\n}`;
  });
  return changed ? next.join('\n\n') : cssText;
}
