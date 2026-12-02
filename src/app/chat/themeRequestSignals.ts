type ThemeInvocationLike = {
  kind?: string;
  status?: string;
};

export function isRecentThemeToolInvocation(tool: ThemeInvocationLike | undefined) {
  if (!tool) return false;
  if (tool.status === 'rolled_back' || tool.status === 'superseded' || tool.status === 'failed') {
    return false;
  }

  return (
    tool.kind === 'applyThemeCoordinates'
    || tool.kind === 'applySurfaceTokens'
    || tool.kind === 'patchRawCss'
    || tool.kind === 'readThemeCss'
    || tool.kind === 'editThemeCss'
    || tool.kind === 'appendThemeCss'
    || tool.kind === 'insertThemeCss'
    || tool.kind === 'deleteThemeCss'
    || tool.kind === 'replaceThemeCss'
    || tool.kind === 'inspectThemeRender'
    || tool.kind === 'applyPreset'
  );
}
