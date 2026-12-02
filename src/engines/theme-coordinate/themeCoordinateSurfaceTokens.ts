import { normalizeThemeCoordinateSurfaceRefs } from './themeCoordinateStableAction';
import { THEME_COORDINATE_SURFACE_CODE } from './themeCoordinateSurfaceMeta';

export const SURFACE_TOKEN_TEXTURES = [
  'none',
  'glass',
  'frosted-glass',
  'pearlescent',
  'wash-cloud',
  'paper',
  'linen',
  'noise'
] as const;

export const SURFACE_TOKEN_GRADIENT_MODES = ['none', 'linear', 'radial', 'sweep'] as const;

type SurfaceTokenTexture = typeof SURFACE_TOKEN_TEXTURES[number];
type SurfaceTokenGradientMode = typeof SURFACE_TOKEN_GRADIENT_MODES[number];

export type ThemeCoordinateSurfaceTokenSpec = {
  hue: number;
  saturation: number;
  lightness: number;
  opacity: number;
  radius: number;
  borderW: number;
  blur: number;
  shadowDepth: number;
  texture: SurfaceTokenTexture;
  gradientMode: SurfaceTokenGradientMode;
  gradientAngle: number;
  accentHue: number;
};

export type ThemeCoordinateFocusedSurfaceSnapshot = {
  surfaceCode: string;
  surfaceLabel: string;
  currentSpec: ThemeCoordinateSurfaceTokenSpec;
};

export type ThemeCoordinateSurfaceTokenInput = {
  surface: string;
  spell: string;
  hue?: number;
  saturation?: number;
  lightness?: number;
  opacity?: number;
  radius?: number;
  borderW?: number;
  blur?: number;
  shadowDepth?: number;
  texture?: string;
  gradientMode?: string;
  gradientAngle?: number;
  accentHue?: number;
  label?: string;
};

export function themeCoordinateSurfaceFromCode(input: string) {
  return normalizeThemeCoordinateSurfaceRefs([input])[0] ?? null;
}

export function normalizeThemeCoordinateSurfaceCode(input: string) {
  const surface = themeCoordinateSurfaceFromCode(input);
  return surface ? THEME_COORDINATE_SURFACE_CODE[surface] : null;
}
