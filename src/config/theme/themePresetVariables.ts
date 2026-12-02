import type { ThemeVariables } from '../../types/domain';

export const THEME_PALETTE_KEYS = [
  '--bg',
  '--chat-bg',
  '--cool-bg',
  '--warm-bg',
  '--cool-surface',
  '--warm-surface',
  '--cool-surface-solid',
  '--warm-surface-solid',
  '--cool-surface-deep',
  '--warm-surface-deep',
  '--cool-border',
  '--warm-border',
  '--cool-border-hover',
  '--warm-border-hover',
  '--cool-text',
  '--warm-text',
  '--cool-text-soft',
  '--warm-text-soft',
  '--cool-text-muted',
  '--warm-text-muted',
  '--cool-accent',
  '--warm-accent',
  '--cool-accent-soft',
  '--warm-accent-soft',
  '--cool-accent-glow',
  '--warm-accent-glow',
  '--surface',
  '--surface-solid',
  '--surface-deep',
  '--border',
  '--border-hover',
  '--text',
  '--text-soft',
  '--text-muted',
  '--accent',
  '--accent-soft',
  '--accent-glow',
  '--card-bg',
  '--shadow',
  '--shadow-hover',
  '--shadow-panel',
  '--shadow-bubble',
  '--bubble-user',
  '--bubble-ai',
  '--radius-sm',
  '--radius-md',
  '--radius-lg',
  '--radius-xl',
  '--radius-2xl',
  '--radius-pill',
  '--radius-panel'
] as const;

export type ThemePaletteKey = (typeof THEME_PALETTE_KEYS)[number];

const COOL_ALIAS_MAP: ReadonlyArray<readonly [ThemePaletteKey, ThemePaletteKey]> = [
  ['--bg', '--chat-bg'],
  ['--bg', '--cool-bg'],
  ['--surface', '--cool-surface'],
  ['--surface-solid', '--cool-surface-solid'],
  ['--surface-deep', '--cool-surface-deep'],
  ['--border', '--cool-border'],
  ['--border-hover', '--cool-border-hover'],
  ['--text', '--cool-text'],
  ['--text-soft', '--cool-text-soft'],
  ['--text-muted', '--cool-text-muted'],
  ['--accent', '--cool-accent'],
  ['--accent-soft', '--cool-accent-soft'],
  ['--accent-glow', '--cool-accent-glow']
];

const WARM_ALIAS_MAP: ReadonlyArray<readonly [ThemePaletteKey, ThemePaletteKey]> = [
  ['--bg', '--warm-bg'],
  ['--surface', '--warm-surface'],
  ['--surface-solid', '--warm-surface-solid'],
  ['--surface-deep', '--warm-surface-deep'],
  ['--border', '--warm-border'],
  ['--border-hover', '--warm-border-hover'],
  ['--text', '--warm-text'],
  ['--text-soft', '--warm-text-soft'],
  ['--text-muted', '--warm-text-muted'],
  ['--accent', '--warm-accent'],
  ['--accent-soft', '--warm-accent-soft'],
  ['--accent-glow', '--warm-accent-glow']
];

function syncAliases(
  variables: ThemeVariables,
  mappings: ReadonlyArray<readonly [ThemePaletteKey, ThemePaletteKey]>
) {
  mappings.forEach(([source, alias]) => {
    if (variables[alias] || !variables[source]) return;
    variables[alias] = variables[source];
  });
}

export function normalizeThemeVariables(input: ThemeVariables): ThemeVariables {
  const normalized: ThemeVariables = {};

  THEME_PALETTE_KEYS.forEach((key) => {
    const value = input[key];
    if (value) {
      normalized[key] = value.trim();
    }
  });

  syncAliases(normalized, COOL_ALIAS_MAP);
  syncAliases(normalized, WARM_ALIAS_MAP);
  return normalized;
}

// New themes start from a flat, neutral palette. Legacy warm/cool keys
// remain aliases for imported skins and previously saved theme files.
const BASE_PALETTE = {
  '--bg': 'var(--global-paper)',
  '--surface': 'var(--global-panel)',
  '--surface-solid': 'var(--global-panel)',
  '--surface-deep': 'var(--global-tint)',
  '--border': 'var(--global-rule)',
  '--border-hover': 'var(--global-accent)',
  '--text': 'var(--global-ink)',
  '--text-soft': 'var(--global-muted)',
  '--text-muted': 'var(--global-muted)',
  '--accent': 'var(--global-accent)',
  '--accent-soft': 'var(--global-tint)',
  '--accent-glow': 'var(--global-tint)',
  '--card-bg': 'var(--global-panel)',
  '--shadow': 'none',
  '--shadow-hover': 'none',
  '--shadow-panel': 'none',
  '--shadow-bubble': 'none',
  '--bubble-user': 'var(--global-tint)',
  '--bubble-ai': 'var(--global-panel)',
  '--radius-sm': '8px',
  '--radius-md': '8px',
  '--radius-lg': '8px',
  '--radius-xl': '8px',
  '--radius-2xl': '8px',
  '--radius-pill': '20px',
  '--radius-panel': '8px'
} as const satisfies ThemeVariables;

export const CUSTOM_THEME_BASE_VARIABLES = normalizeThemeVariables(BASE_PALETTE) as Record<ThemePaletteKey, string>;
export const PURE_CANVAS_THEME_VARIABLES: Record<ThemePaletteKey, string> = { ...CUSTOM_THEME_BASE_VARIABLES };
