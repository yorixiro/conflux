import type { ThemePreset, ThemeVariables } from '../../types/domain';
import { CUSTOM_THEME_BASE_VARIABLES, normalizeThemeVariables } from './themePresetVariables';

export function createPreset(
  id: string,
  name: string,
  mood: string,
  description: string,
  cssVariables: ThemeVariables,
  options: {
    css: string;
    recipe?: ThemePreset['recipe'];
    styleLabel?: string;
    visibleInStudio?: boolean;
  }
): ThemePreset {
  const baseVariables = normalizeThemeVariables(CUSTOM_THEME_BASE_VARIABLES);
  const overrideVariables = normalizeThemeVariables(cssVariables);

  return {
    id,
    name,
    mood,
    description,
    css: options.css,
    recipe: options.recipe,
    styleLabel: options.styleLabel,
    visibleInStudio: options.visibleInStudio ?? true,
    cssVariables: {
      ...baseVariables,
      ...overrideVariables
    }
  };
}
