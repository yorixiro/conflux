import { buildThemeSelectorHints } from '../../engines/tool-protocol/themeSelectorPromptCatalog';
import { isPolarisToolGroupEnabled } from '../../engines/tool-protocol/toolAvailability';
import type {
  ChatMessage,
  ThemeFrame,
  ToolInvocation,
  ThemeToolMode,
  World,
  CollectionShelf,
  ModelTier
} from '../../types/domain';
import type { AssistantToolContext } from '../../engines/tool-protocol/assistantToolProtocolTypes';
import { isRecentThemeToolInvocation } from './themeRequestSignals';

function findLatestMessage(messages: ChatMessage[], matches: (message: ChatMessage) => boolean) {
  for (let index = messages.length - 1; index >= 0; index--) {
    if (matches(messages[index])) return messages[index];
  }
}

function buildThemeFocus(tool: ToolInvocation | undefined): AssistantToolContext['themeFocus'] {
  if (!tool) return undefined;

  const recentSurfaceLabels = Array.from(new Set([
    ...(tool.themeSurfaceLabels ?? []),
    tool.targetLabel ?? null,
    tool.themeIntentLabel ?? null
  ].filter((value): value is string => Boolean(value?.trim())))).slice(0, 4);
  const scopeLabel = tool.themeScope === 'app'
    ? '整页'
    : tool.themeScope === 'collection'
      ? '收藏区局部'
      : tool.themeScope === 'chat'
        ? '对话区局部'
        : undefined;

  if (!scopeLabel && recentSurfaceLabels.length === 0 && !tool.summary.trim()) {
    return undefined;
  }

  return {
    scopeLabel,
    recentSurfaceLabels,
    recentSummary: tool.summary.trim() || undefined,
    avoidGlobalPreset: tool.themeScope !== 'app'
  };
}

function isTerminalToolInvocation(tool: ToolInvocation | undefined) {
  return tool?.status === 'executed' || tool?.status === 'applied' || tool?.status === 'saved';
}

function buildRecentToolHistory(messages: ChatMessage[]): AssistantToolContext['recentToolHistory'] {
  const recentMessage = findLatestMessage(messages, (message) => isTerminalToolInvocation(message.toolInvocation));
  const tool = recentMessage?.toolInvocation;
  if (!tool) return undefined;

  const summary = tool.summary.trim();
  return {
    kind: tool.kind,
    title: tool.title,
    summary: summary ? summary.slice(0, 140) : undefined,
    targetLabel: tool.targetLabel?.trim() || undefined,
    status: tool.status as 'executed' | 'applied' | 'saved'
  };
}

export function buildThemeToolContext(args: {
  messages: ChatMessage[];
  activeWorld: World;
  collectionShelf: CollectionShelf;
  themeToolMode: ThemeToolMode;
  themePreviewActive: boolean;
  currentThemeFrame: ThemeFrame;
  recentThemeToolModeSwitch?: {
    from: ThemeToolMode;
    to: ThemeToolMode;
  };
  modelTier: ModelTier;
  enabledToolGroups?: AssistantToolContext['enabledToolGroups'];
  chatAvatarLayoutEnabled?: boolean;
}) {
  const themeEnabled = isPolarisToolGroupEnabled(args.enabledToolGroups, 'theme');
  const creative = themeEnabled && args.themeToolMode === 'creative';
  const recentToolHistory = buildRecentToolHistory(args.messages);
  const recentThemeTool = creative
    ? findLatestMessage(args.messages, (message) => isRecentThemeToolInvocation(message.toolInvocation))?.toolInvocation
    : undefined;
  const themeFocus = buildThemeFocus(recentThemeTool);
  const selectorHints = creative ? buildThemeSelectorHints({
    activeWorld: args.activeWorld,
    collectionShelf: args.collectionShelf,
    modelTier: args.modelTier,
    chatAvatarLayoutEnabled: args.chatAvatarLayoutEnabled,
    requestText: [
      findLatestMessage(args.messages, (message) => message.role === 'user')?.content,
      themeFocus?.scopeLabel,
      ...(themeFocus?.recentSurfaceLabels ?? []),
      themeFocus?.recentSummary,
      recentToolHistory?.targetLabel,
      recentToolHistory?.summary
    ].filter(Boolean).join('\n')
  }) : [];

  return {
    selectorHints,
    toolContext: {
      themeContextMode: creative && args.themePreviewActive ? 'focused' : 'none',
      themeFocus,
      themeModeSwitchHint: themeEnabled ? args.recentThemeToolModeSwitch : undefined,
      recentToolHistory,
      modelTier: args.modelTier,
      enabledToolGroups: args.enabledToolGroups,
      themeToolMode: creative ? 'creative' : 'off',
      toolEnforcementMode: 'normal',
      toolEnforcementScope: undefined,
      themePreviewActive: creative && args.themePreviewActive,
      themeSnapshot: creative ? args.currentThemeFrame : undefined
    } satisfies Pick<
      AssistantToolContext,
      | 'themeContextMode'
      | 'themeFocus'
      | 'themeModeSwitchHint'
      | 'recentToolHistory'
      | 'modelTier'
      | 'enabledToolGroups'
      | 'themeToolMode'
      | 'toolEnforcementMode'
      | 'toolEnforcementScope'
      | 'themePreviewActive'
      | 'themeSnapshot'
    >
  };
}
