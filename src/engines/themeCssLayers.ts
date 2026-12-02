import type { ThemeCoordinateGeneratedPatch } from './theme-coordinate/themeCoordinateGeneratedPatch';
import { wrapThemeCssLayer } from './themeCssLayerBlocks';

export function serializeThemeCoordinateGeneratedPatch(patch: ThemeCoordinateGeneratedPatch): string {
  return [
    ...(patch.comments ?? []),
    ...patch.layers.map((layer) => wrapThemeCssLayer(layer.layerId, layer.cssText))
  ].filter(Boolean).join('\n\n');
}
