export type RoomPage = 'app' | 'providers' | 'identity' | 'prompt' | 'route' | 'engine' | 'custom' | 'mcp' | 'memory' | 'appearance' | 'appearance-css' | 'appearance-library' | 'automation' | 'preview' | 'logs';

export function resolveRoomSettingsSurface(page: RoomPage | null): 'drawer' | 'modal' | 'page' {
  if (page === null || page === 'route' || page === 'engine' || page === 'appearance') return 'drawer';
  if (page === 'identity') return 'modal';
  return 'page';
}

export function resolveRoomSettingsParent(page: RoomPage | null, providerParent: 'route' | 'app'): RoomPage | null {
  if (page === 'preview') return 'prompt';
  if (page === 'providers') return providerParent;
  if (page === 'custom') return 'route';
  if (page === 'appearance-css' || page === 'appearance-library') return 'appearance';
  return null;
}
