import type { AssistantToolContext } from './assistantToolProtocolTypes';
import { buildCreativeThemeToolRules } from './toolRegistryThemeRulesCreative';
export { buildThemeSnapshotPrompt } from './toolRegistryThemeRulesShared';

export function buildThemeToolRules(context?: AssistantToolContext) {
  return context?.themeToolMode === 'creative' ? buildCreativeThemeToolRules(context) : [];
}
