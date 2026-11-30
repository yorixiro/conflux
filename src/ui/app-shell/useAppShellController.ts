import { useSpaceStore } from '../../stores/spaceStore';
import { useMemo } from 'react';
import { buildConversationCardSummary } from '../../app/collection/conversationCardSummary';
import { resolveCollectionRenderItemCount } from '../../app/shell/collectionRenderLoad';
import { deriveAppShellState } from '../../app/shell/deriveAppShellState';
import { useAppShellStoreBindings } from '../../app/shell/useAppShellStoreBindings';
import { createCompanionPersonaProjection } from '../../engines/companion';
import {
  conversationMatchesCollaboratorScope,
  resolveConversationCollaboratorId,
  resolveChatSidebarScope
} from '../../engines/conversationOwnership';
import { useCollectionShellState } from './useCollectionShellState';
import { useAppShellNavigationActions } from './useAppShellNavigationActions';
import { useCollaboratorFrontstageSync } from './useCollaboratorFrontstageSync';
import { useEditingCollaboratorFrontstageSync } from './useEditingCollaboratorFrontstageSync';
import { useAppShellOverlayController } from './useAppShellOverlayController';
import { useAppShellWorldController } from './useAppShellWorldController';
import { useThemeSessionActions } from '../../app/theme/useThemeSessionActions';
import { useAbortStreamingCleanupEffect } from '../worlds/chat/effects/useAbortStreamingCleanupEffect';
import { useChatUiState } from '../worlds/chat/context/ChatUiState';
import { useI18n } from '../../i18n';
import type { AppTriggerChatRuntimePort } from '../../app/shell/useAppTriggerRuntime';

export function useAppShellController() {
  const chatUi = useChatUiState();
  const { t } = useI18n();
  useAbortStreamingCleanupEffect(chatUi);
  const stores = useAppShellStoreBindings();
  const {
    space: {
      activeWorld,
      setWorld,
      toggleWorld,
      collectionShelf,
      setCollectionShelf,
      frontstageCollaboratorId,
      collectionProjectId,
      editingCollaboratorId,
      setFrontstageCollaboratorId,
      setEditingCollaboratorId,
      clearPendingAttachments,
      clearPendingCardReference,
      replyNotifications,
      dismissReplyNotification,
      activeThemePreview,
      theme,
      customization,
      displayPreferences
    },
    collaborator: {
      personas,
      activeCollaboratorId,
    },
    runtime: {
      companionConnections,
      companionSnapshots
    },
    chat: {
      conversations,
      loadedMessageConversationIds,
      activeConversationId,
      activeConversationTitle,
      activeConversationCollaboratorId,
      activeConversationMessageCount,
      createConversation,
      renameConversation,
      toggleConversationPinned,
      deleteConversation,
      setActiveConversation
    },
    collection: {
      collectionHydrated,
      collectionCards,
      imageCards,
      roomProjects,
      projectFiles,
      backfillOwnershipFromConversations
    }
  } = stores;
  const collaborators = useMemo(
    () => [
      ...personas,
      ...companionConnections.map((connection) =>
        createCompanionPersonaProjection(connection, companionSnapshots[connection.id] ?? null)
      )
    ],
    [companionConnections, companionSnapshots, personas]
  );
  const activeConversationCollaboratorName = collaborators.find((persona) => persona.id === activeConversationCollaboratorId)?.name ?? null;
  const frontstageCollaborator = collaborators.find((persona) => persona.id === frontstageCollaboratorId) ?? null;
  const frontstageCollaboratorName = frontstageCollaborator?.name ?? null;
  const collaboratorIds = useMemo(() => collaborators.map((collaborator) => collaborator.id), [collaborators]);
  const sidebarScopeId = resolveChatSidebarScope({
    activeWorld,
    activeConversationId,
    activeConversationCollaboratorId,
    frontstageCollaboratorId,
    knownCollaboratorIds: collaboratorIds
  });
  const sidebarCollaborator = collaborators.find((persona) => persona.id === sidebarScopeId) ?? null;
  const allChatConversations = useMemo(
    () => {
      const projectTitleById = new Map(roomProjects.map((project) => [project.id, project.title.trim() || t('common.untitledWorkspace')]));
      return conversations
        .filter((conversation) => conversationMatchesCollaboratorScope(conversation, null, collaboratorIds))
        .map((conversation) => {
          const summary = buildConversationCardSummary(conversation);
          return {
            ...summary,
            activeProjectTitle: summary.activeProjectId ? projectTitleById.get(summary.activeProjectId) ?? t('common.workspace') : null
          };
        });
    },
    [collaboratorIds, conversations, roomProjects, t]
  );
  const desktopSidebarConversations = useMemo(
    () => allChatConversations.filter((conversation) => !sidebarScopeId || conversation.collaboratorId === sidebarScopeId),
    [allChatConversations, sidebarScopeId]
  );
  const desktopSidebarShelfItems = useMemo(
    () => [
      { shelf: 'project' as const, label: t('common.workspace') },
      { shelf: 'code' as const, label: t('desktop.navCards') },
      { shelf: 'image' as const, label: t('desktop.navImages') }
    ],
    [t]
  );
  const collectionRenderItemCount = useMemo(
    () => resolveCollectionRenderItemCount({
      collectionShelf,
      frontstageCollaboratorId,
      knownCollaboratorIds: collaboratorIds,
      loadedMessageConversationIds,
      conversations,
      cards: collectionCards,
      imageCards,
      roomProjects,
      projectFiles
    }),
    [
      collaboratorIds,
      collectionShelf,
      frontstageCollaboratorId,
      loadedMessageConversationIds,
      conversations,
      collectionCards,
      imageCards,
      roomProjects,
      projectFiles
    ]
  );

  const collection = useCollectionShellState();
  const themeSession = useThemeSessionActions();
  const chatRuntimePort: AppTriggerChatRuntimePort = useMemo(() => ({
    generationByConversationId: chatUi.generationByConversationId,
    getConversationGenerationControls: chatUi.getConversationGenerationControls,
    setCommandStatus: chatUi.setCommandStatus,
    themeToolModeSwitchRef: chatUi.themeToolModeSwitchRef
  }), [
    chatUi.generationByConversationId,
    chatUi.getConversationGenerationControls,
    chatUi.setCommandStatus,
    chatUi.themeToolModeSwitchRef
  ]);

  useCollaboratorFrontstageSync({
    personas,
    activeCollaboratorId,
    frontstageCollaboratorId,
    setActiveCollaborator: stores.collaborator.setActiveCollaborator
  });
  useEditingCollaboratorFrontstageSync({
    personas,
    editingCollaboratorId,
    frontstageCollaboratorId,
    activeCollaboratorId,
    setEditingCollaboratorId
  });
  const derived = deriveAppShellState({
    activeWorld,
    activeThemePreview,
    personas: collaborators,
    frontstageCollaboratorId,
    activeConversationTitle,
    activeConversationCollaboratorId,
    activeConversationMessageCount,
    collectionRenderItemCount,
    labels: {
      collectionWorld: t('common.room'),
      chatWorld: t('common.conversation'),
      unnamedConversation: t('chat.untitledConversation')
    }
  });
  const navigationActions = useAppShellNavigationActions({
    previewConversationId: derived.previewConversationId,
    personas: collaborators,
    conversations,
    activeWorld,
    frontstageCollaboratorId,
    collectionProjectId,
    activeCollaboratorId,
    activeConversationId,
    activeConversationCollaboratorId,
    activeConversationProjectId: conversations.find((conversation) => conversation.id === activeConversationId)?.activeProjectId ?? null,
    setWorld,
    createConversation,
    setActiveConversation,
    clearPendingAttachments,
    clearPendingCardReference
  });
  const overlays = useAppShellOverlayController({
    stores,
    collection,
    frontstage: {
      frontstageCollaboratorId,
      editingCollaboratorId,
      activeWorld,
      collectionShelf,
      setFrontstageCollaboratorId,
      setEditingCollaboratorId,
      clearPendingAttachments,
      clearPendingCardReference,
      setWorld,
      setCollectionShelf
    }
  });
  const world = useAppShellWorldController({
    activeWorld,
    activeThemePreview,
    collectionShelf,
    toggleWorld,
    derived,
    collection,
    navigationActions,
    chatUi,
    toggleMenu: overlays.toggleMenu,
    openSettings: overlays.collectionOpenSettings,
    openToolbox: () => overlays.openMenuAt('toolbox'),
    openProviderSettings: overlays.collectionOpenProviderSettings
  });
  const desktopSidebarProps = {
    activeWorld,
    activeConversationId,
    collectionShelf,
    collaboratorScopeId: sidebarScopeId,
    currentCollaborator: sidebarCollaborator,
    chatCollaborator: collaborators.find((collaborator) => collaborator.id === activeConversationCollaboratorId) ?? (activeConversationId ? null : frontstageCollaborator),
    collaborators,
    conversations: desktopSidebarConversations,
    contactSummaries: allChatConversations,
    contactConversations: conversations,
    contactLoadedIds: loadedMessageConversationIds,
    contactNotifications: replyNotifications,
    shelfItems: desktopSidebarShelfItems,
    onSelectCollaborator: (collaboratorId: string | null) => {
      if (collaboratorId) overlays.collaboratorActions.talkToCollaborator(collaboratorId);
      else setFrontstageCollaboratorId(null);
    },
    onCreateCustomCollaborator: () => {
      collection.setInfoPageRequest(null);
      setWorld('collection');
      overlays.collectionCreateCustomCollaborator();
    },
    onEditCollaborator: (collaboratorId = frontstageCollaboratorId) => {
      if (!collaboratorId) return;
      collection.setInfoPageRequest({ collaboratorId, tab: 'identity' });
      overlays.collaboratorActions.openCollaboratorInfo(collaboratorId);
    },
    onSelectShelf: (shelf: typeof collectionShelf) => {
      if (shelf === 'info') {
        collection.setInfoPageRequest(null);
        overlays.collaboratorActions.openCollaboratorInfo(activeConversationCollaboratorId ?? frontstageCollaboratorId);
        return;
      }
      setCollectionShelf(shelf);
      setWorld('collection');
    },
    onOpenConversation: (conversationId: string, messageId?: string) => {
      if (conversationId !== activeConversationId) {
        clearPendingAttachments();
        clearPendingCardReference();
      }
      const owner = conversations.find((conversation) => conversation.id === conversationId)?.collaboratorId ?? null;
      setFrontstageCollaboratorId(owner && collaboratorIds.includes(owner) ? owner : null);
      setActiveConversation(conversationId);
      replyNotifications.filter((notification) => notification.conversationId === conversationId)
        .forEach((notification) => dismissReplyNotification(notification.id));
      useSpaceStore.getState().setFocusedMessageTarget(messageId ? { conversationId, messageId } : null);
      setWorld('chat');
    },
    onRenameConversation: renameConversation,
    onToggleConversationPinned: toggleConversationPinned,
    onDeleteConversation: (conversationId: string, title: string) => {
      if (!window.confirm(t('desktop.deleteConversationConfirm', { title }))) return;
      themeSession.rollbackPreviewForConversationDeletion(conversationId);
      deleteConversation(conversationId);
      if (conversationId === activeConversationId) {
        clearPendingAttachments();
        clearPendingCardReference();
      }
    },
    onCreateConversation: navigationActions.openFreshConversation,
    onCreateConversationForCollaborator: (collaboratorId: string) => {
      if (!collaboratorIds.includes(collaboratorId)) return;
      setFrontstageCollaboratorId(collaboratorId);
      navigationActions.openFreshConversationForCollaborator(collaboratorId);
    },
    onOpenGroupWorld: () => {
      clearPendingAttachments();
      clearPendingCardReference();
      setWorld('group');
    },
    onOpenSettings: overlays.collectionOpenSettings
  };
  const openReplyNotification = (notification: typeof replyNotifications[number]) => {
    if (notification.conversationId !== activeConversationId) {
      clearPendingAttachments();
      clearPendingCardReference();
    }
    setFrontstageCollaboratorId(notification.collaboratorId);
    setActiveConversation(notification.conversationId);
    setWorld('chat');
    dismissReplyNotification(notification.id);
  };
  return {
    activeWorld,
    shellWorld: world.shellWorld,
    activeChatDensity: derived.activeChatDensity,
    customization,
    displayPreferences,
    theme,
    worldPresence: world.worldPresence,
    collectionSearchOpen: collection.searchOpen,
    collectionCollaboratorSwitchOpen: collection.collaboratorSwitchOpen,
    setCollectionCollaboratorSwitchOpen: collection.setCollaboratorSwitchOpen,
    collectionInfoFullscreenOpen: collection.infoFullscreenOpen,
    collectionInfoPageRequest: collection.infoPageRequest,
    setCollectionInfoFullscreenOpen: collection.setInfoFullscreenOpen,
    collectionDetailOpen: collection.detailOpen,
    setCollectionDetailOpen: collection.setDetailOpen,
    collectionCreateCustomCollaborator: overlays.collectionCreateCustomCollaborator,
    collectionOpenProviderSettings: overlays.collectionOpenProviderSettings,
    collectionOpenSettings: overlays.collectionOpenSettings,
    openQuickMenuPage: overlays.openMenuAt,
    openBackupSettings: () => overlays.openMenuAt('backup'),
    collectionOpenDesktopLocalSettings: overlays.collectionOpenDesktopLocalSettings,
    collectionDeleteCollaborator: overlays.collaboratorActions.deleteCollaboratorFromPanel,
    canReviveTheme: overlays.canReviveTheme,
    restoreLastThemeSkin: overlays.restoreLastThemeSkin,
    restoreDefaultTheme: overlays.restoreDefaultTheme,
    topbarProps: {
      ...world.topbarProps,
      state: {
        ...world.topbarProps.state,
        menuOpen: overlays.modals.menuOpen
      }
    },
    chatRuntimePort,
    collectionOwnershipBackfillPort: {
      collectionHydrated,
      conversations,
      backfillOwnershipFromConversations
    },
    chatWorldProps: world.chatWorldProps,
    groupWorldProps: world.groupWorldProps,
    desktopSidebarProps,
    selectedRoleId: frontstageCollaboratorId,
    pageRoleOptions: activeWorld === 'collection' && collectionShelf === 'album' ? personas : collaborators,
    onSelectPageRole: (id: string | null) => {
      if (id && !collaboratorIds.includes(id)) return;
      if (activeWorld === 'chat') {
        if (id && id !== activeConversationCollaboratorId) overlays.collaboratorActions.talkToCollaborator(id);
        else if (id) setFrontstageCollaboratorId(id);
        return;
      }
      if (activeWorld !== 'collection' || id === frontstageCollaboratorId) return;
      if (collectionShelf === 'album' && id && !personas.some((persona) => persona.id === id)) return;
      if (collectionShelf === 'info') {
        if (!id) return;
        collection.setInfoPageRequest(null);
      }
      // Only change the page scope. Never reassign the active conversation or project.
      setFrontstageCollaboratorId(id);
    },
    openChatList: () => setWorld('chat'),
    replyNotificationProps: {
      notifications: replyNotifications,
      activeWorld,
      activeConversationId,
      onOpen: openReplyNotification,
      onDismiss: dismissReplyNotification
    },
    overlaysProps: overlays.overlaysProps,
    screenshotDebugContext: {
      activeConversationTitle,
      activeConversationMessageCount,
      collectionRenderItemCount,
      activeConversationCollaboratorName,
      frontstageCollaboratorName
    },
    collaboratorTransitionKey: frontstageCollaboratorId ?? '__aggregate__'
  };
}
