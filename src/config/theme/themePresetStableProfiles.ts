type ThemePresetStableMood = 'warm' | 'night' | 'airy' | 'sharp' | 'sweet' | 'quiet' | 'dreamy';
type ThemePresetStableMaterial = 'matte' | 'paper' | 'glass' | 'glow';
type ThemePresetStableDensity = 'airy' | 'balanced';
type ThemePresetStableDepth = 'flat' | 'soft' | 'lifted';

export type ThemePresetStableProfile = {
  seedColor: string;
  mood?: ThemePresetStableMood;
  material?: ThemePresetStableMaterial;
  density?: ThemePresetStableDensity;
  depth?: ThemePresetStableDepth;
  intensity?: number;
};

const THEME_PRESET_STABLE_PROFILES: Record<string, ThemePresetStableProfile> = {
  'polaris-default': {
    seedColor: '#bca27d',
    mood: 'warm',
    material: 'matte',
    depth: 'soft',
    intensity: 0.42
  },
  'keke-doodle': {
    seedColor: '#b0838c',
    mood: 'sweet',
    material: 'paper',
    density: 'balanced',
    depth: 'soft',
    intensity: 0.5
  },
  'keke-pois': {
    seedColor: '#a5858c',
    mood: 'quiet',
    material: 'paper',
    density: 'airy',
    depth: 'flat',
    intensity: 0.42
  },
};

export function getThemePresetStableProfile(presetId: string | null | undefined) {
  if (!presetId) return null;
  return THEME_PRESET_STABLE_PROFILES[presetId] ?? null;
}
