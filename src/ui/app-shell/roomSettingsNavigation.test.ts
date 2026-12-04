import { describe, expect, it } from 'vitest';
import { resolveRoomSettingsParent, resolveRoomSettingsSurface, type RoomPage } from './roomSettingsNavigation';

describe('room settings presentation', () => {
  it('keeps only quick controls in the drawer', () => {
    for (const page of [null, 'route', 'engine', 'appearance'] as const) {
      expect(resolveRoomSettingsSurface(page)).toBe('drawer');
    }
    expect(resolveRoomSettingsSurface('identity')).toBe('modal');
  });
  it('gives complex management a full page', () => {
    const pages: RoomPage[] = ['app', 'providers', 'prompt', 'memory', 'mcp', 'automation', 'preview', 'logs', 'custom', 'appearance-css', 'appearance-library'];
    for (const page of pages) expect(resolveRoomSettingsSurface(page)).toBe('page');
  });
  it('returns nested editors to their origin', () => {
    expect(resolveRoomSettingsParent('providers', 'route')).toBe('route');
    expect(resolveRoomSettingsParent('providers', 'app')).toBe('app');
    expect(resolveRoomSettingsParent('preview', 'route')).toBe('prompt');
    expect(resolveRoomSettingsParent('appearance-css', 'route')).toBe('appearance');
    expect(resolveRoomSettingsParent('custom', 'route')).toBe('route');
    expect(resolveRoomSettingsParent('memory', 'route')).toBeNull();
  });
});
