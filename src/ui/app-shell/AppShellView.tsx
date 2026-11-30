import { Suspense, useState } from 'react';
import { AppShellOverlays } from '../AppShellOverlays';
import { Icon } from '../Icon';
import { RoleSelect } from './RoleSelect';
import { AppReplyNotificationStack } from './AppReplyNotificationStack';
import { ConfluxHome } from './ConfluxHome';
import { MobileBottomNavigation } from './MobileBottomNavigation';
import type { CollectionShelf } from '../../types/domain';
import { useSpaceStore } from '../../stores/spaceStore';
import '../keke-original';
import './GlobalAppearance.css';
import type { AppTopbarActions } from '../shell/AppTopbar';
import { DesktopAppShellFrame } from './DesktopAppShellFrame';
import { DesktopAppSidebar } from './DesktopAppSidebar';
import { useContactUnread } from './useContactUnread';
import { MobileAppShellFrame } from './MobileAppShellFrame';
import { ConfluxQuickSettingsDrawer } from './ConfluxQuickSettingsDrawer';
import { PersistenceReadFailureNotice } from './PersistenceReadFailureNotice';
import { WorldFrameBoundary, WorldFrameFallback } from './WorldFrameBoundary';
import type { useAppShellViewController } from './useAppShellViewController';

type AppShellViewProps = ReturnType<typeof useAppShellViewController> & {
  onHomeOpenChange: (open: boolean) => void;
};

export function AppShellView({
  homeOpen,
  onHomeOpenChange,
  activeWorld,
  shellWorld,
  activeChatDensity,
  customization,
  displayPreferences,
  themeTransitionPhase,
  showChatHub,
  setChatHubOpen,
  chatSkinActive,
  worldPresence,
  collectionSearchOpen,
  collectionCollaboratorSwitchOpen,
  setCollectionCollaboratorSwitchOpen,
  collectionInfoFullscreenOpen,
  collectionInfoPageRequest,
  setCollectionInfoFullscreenOpen,
  collectionDetailOpen,
  setCollectionDetailOpen,
  collectionCreateCustomCollaborator,
  collectionOpenProviderSettings,
  collectionOpenSettings,
  openQuickMenuPage,
  collectionOpenDesktopLocalSettings,
  collectionDeleteCollaborator,
  collaboratorTransitionKey,
  topbarProps,
  chatWorldProps,
  groupWorldProps,
  desktopSidebarProps,
  selectedRoleId,
  onSelectPageRole,
  openChatList,
  replyNotificationProps,
  overlaysProps,
  startupThemeReady,
  persistenceReadFailureNotice,
  onRetryPersistenceReadFailure,
  onOpenBackupFromReadFailure,
  isWorldSwitching,
  isCollaboratorTransitionActive,
  backgroundUrl,
  backgroundBlur,
  starStyle,
  appLayoutSurface,
  hasWideLayout,
  showDesktopSidebar,
  effectiveDesktopSidebarCollapsed,
  CollectionWorld,
  ChatWorld,
  GroupWorld,
  worldRetryKeys,
  retryWorldFrame,
  toggleDesktopSidebarCollapsed,
  collectionScopeDrawerOpen,
  collectionFrameInteractive,
  chatFrameInteractive,
  groupFrameInteractive,
  quickSettingsOpen,
  setQuickSettingsOpen
}: AppShellViewProps) {
  const kekePresetId = useSpaceStore((space) => space.theme.activePresetId);
  const kekeOriginalActive = (kekePresetId === 'keke-doodle' || kekePresetId === 'keke-pois') && chatSkinActive;
  const useBottomNavigation = appLayoutSurface !== 'desktop';
  const useDesktopSidebar = showDesktopSidebar && !useBottomNavigation;
  // Omit the home action in chat rather than assigning undefined to an exact optional callback.
  const mobileTopbarActions: AppTopbarActions = { ...topbarProps.actions };
  if (activeWorld === 'chat') delete mobileTopbarActions.onOpenHome;
  const chatCollaborator = desktopSidebarProps.chatCollaborator;
  const contactUnreadIds = useContactUnread(
    desktopSidebarProps.contactConversations,
    desktopSidebarProps.contactLoadedIds,
    replyNotificationProps.notifications,
    activeWorld === 'chat' && !homeOpen && !showChatHub ? desktopSidebarProps.activeConversationId : null
  );
  // Gear buttons edit their own AI, even when another conversation is active.
  const [roomSettingsTargetId, setRoomSettingsTargetId] = useState<string | null>(null);
  const roomSettingsPersona = roomSettingsTargetId
    ? desktopSidebarProps.collaborators.find((persona) => persona.id === roomSettingsTargetId) ?? null
    : chatCollaborator;
  const openRoomSettings = (collaboratorId?: string) => {
    setRoomSettingsTargetId(collaboratorId ?? chatCollaborator?.id ?? null);
    setQuickSettingsOpen(true);
  };
  const closeRoomSettings = () => {
    setQuickSettingsOpen(false);
    setRoomSettingsTargetId(null);
  };
  const onOpenHomeConversation = (id: string) => {
    desktopSidebarProps.onOpenConversation(id);
    setChatHubOpen(false);
    onHomeOpenChange(false);
  };
  const onOpenHomeShelf = (shelf: CollectionShelf) => {
    desktopSidebarProps.onSelectShelf(shelf);
    onHomeOpenChange(false);
  };
  const onOpenHomeGroup = () => {
    desktopSidebarProps.onOpenGroupWorld();
    onHomeOpenChange(false);
  };
  const onNewHomeConversation = () => {
    if (desktopSidebarProps.collaborators.length) desktopSidebarProps.onCreateConversation();
    else desktopSidebarProps.onCreateCustomCollaborator();
    setChatHubOpen(false);
    onHomeOpenChange(false);
  };

  const roleHeader = activeWorld === 'chat' || activeWorld === 'collection' ? (
    <div className="conflux-role-header">
      <span>{activeWorld === 'chat' ? '对话' : topbarProps.state.collectionShelf === 'album' ? '心弦' : topbarProps.state.collectionShelf === 'info' ? '角色设置' : '工坊'}</span>
      <RoleSelect
        personas={desktopSidebarProps.collaborators}
        value={activeWorld === 'chat' ? chatCollaborator?.id ?? null : selectedRoleId}
        emptyLabel={activeWorld === 'chat' || topbarProps.state.collectionShelf === 'info' ? '选择 AI' : topbarProps.state.collectionShelf === 'album' ? '自己' : '全部角色'}
        allowEmpty={activeWorld === 'collection' && topbarProps.state.collectionShelf !== 'info'}
        onChange={(id) => {
          onSelectPageRole(id);
          if (activeWorld === 'chat' && id) setChatHubOpen(false);
        }}
      />
    </div>
  ) : null;
  const worldStack = (
    <section className="world-stack">
      {worldPresence.renderCollection && (
        <div
          className={`world-frame collection-frame ${activeWorld === 'collection' ? 'active' : ''} ${collectionFrameInteractive ? 'interactive' : ''} ${worldPresence.hideCollection ? 'occluded' : ''} ${collectionDetailOpen ? 'detail-open' : ''}`}
        >
          <WorldFrameBoundary
            world="collection"
            retryKey={worldRetryKeys.collection}
            onRetry={() => retryWorldFrame('collection')}
          >
            <Suspense fallback={<WorldFrameFallback world="collection" />}>
              <CollectionWorld
                infoPageRequest={collectionInfoPageRequest}
                searchOpen={collectionSearchOpen}
                onToggleSearch={topbarProps.actions.onToggleSearch}
                collaboratorSwitchOpen={collectionScopeDrawerOpen}
                onCollaboratorSwitchOpenChange={setCollectionCollaboratorSwitchOpen}
                onDeleteCollaborator={collectionDeleteCollaborator}
                onOpenSettings={collectionOpenSettings}
                infoFullscreenOpen={collectionInfoFullscreenOpen}
                onInfoFullscreenOpenChange={setCollectionInfoFullscreenOpen}
                onDetailOpenChange={setCollectionDetailOpen}
                onCreateCustomCollaborator={collectionCreateCustomCollaborator}
                onBackToChat={useBottomNavigation ? () => { openChatList(); setChatHubOpen(true); } : topbarProps.actions.onOpenPreviewChat}
                onOpenProviderSettings={collectionOpenProviderSettings}
                onOpenDesktopLocalSettings={collectionOpenDesktopLocalSettings}
                sectionNavigation={useBottomNavigation}
              />
            </Suspense>
          </WorldFrameBoundary>
        </div>
      )}
      {worldPresence.renderChat && (
        <div className={`world-frame chat-frame ${activeWorld === 'chat' ? 'active' : ''} ${chatFrameInteractive ? 'interactive' : ''} ${worldPresence.hideChat ? 'occluded' : ''}`}>
          <WorldFrameBoundary
            world="chat"
            retryKey={worldRetryKeys.chat}
            onRetry={() => retryWorldFrame('chat')}
          >
            <Suspense fallback={<WorldFrameFallback world="chat" />}>
              <ChatWorld {...chatWorldProps} />
            </Suspense>
          </WorldFrameBoundary>
        </div>
      )}
      {worldPresence.renderGroup && (
        <div className={`world-frame group-frame ${activeWorld === 'group' ? 'active' : ''} ${groupFrameInteractive ? 'interactive' : ''} ${worldPresence.hideGroup ? 'occluded' : ''}`}>
          <WorldFrameBoundary
            world="group"
            retryKey={worldRetryKeys.group}
            onRetry={() => retryWorldFrame('group')}
          >
            <Suspense fallback={<WorldFrameFallback world="group" />}>
              <GroupWorld {...groupWorldProps} />
            </Suspense>
          </WorldFrameBoundary>
        </div>
      )}
    </section>
  );

  return (
    <main
      id={kekeOriginalActive ? 'chat' : undefined}
      data-conflux-chat-theme={chatSkinActive ? 'active' : undefined}
      className={`app-shell ${useBottomNavigation && !kekeOriginalActive ? 'has-mobile-bottom-navigation' : ''} app-layout-${appLayoutSurface} ${hasWideLayout ? 'app-layout-wide' : 'app-layout-compact'} ${useDesktopSidebar ? 'has-desktop-sidebar' : ''} ${useDesktopSidebar && effectiveDesktopSidebarCollapsed ? 'desktop-sidebar-collapsed' : ''} ${homeOpen ? 'home' : activeWorld} world-chroma-${shellWorld} chat-render-${activeChatDensity} ${isWorldSwitching ? 'world-switching' : ''} ${isCollaboratorTransitionActive ? 'collaborator-transition-active' : ''} ${themeTransitionPhase ? `theme-transition-${themeTransitionPhase}` : ''}`}
      style={starStyle}
    >
      {backgroundUrl && chatSkinActive ? (
        <div className="app-shell-background-override" aria-hidden="true">
          <div
            className="app-shell-background-image"
            style={{
              backgroundImage: `url("${backgroundUrl}")`,
              backgroundSize: customization.backgroundFit,
              opacity: customization.backgroundOpacity,
              filter: backgroundBlur > 0 ? `blur(${backgroundBlur}px)` : undefined
            }}
          />
          <div
            className="app-shell-background-dim"
            style={{
              opacity: customization.backgroundDim
            }}
          />
        </div>
      ) : null}
      <div className="theme-transition-veil" aria-hidden="true" />
      <div className="collaborator-transition-veil" aria-hidden="true" />
      {!startupThemeReady ? <div className="startup-theme-veil" aria-hidden="true" /> : null}
      {homeOpen ? (
        <ConfluxHome
          conversations={desktopSidebarProps.conversations}
          activeConversationId={desktopSidebarProps.activeConversationId}
          collaboratorCount={desktopSidebarProps.collaborators.length}
          onOpenConversation={onOpenHomeConversation}
          onNewConversation={onNewHomeConversation}
          onOpenShelf={onOpenHomeShelf}
          onOpenGroup={onOpenHomeGroup}
        />
      ) : useDesktopSidebar ? (
        <DesktopAppShellFrame
          desktopSidebarProps={{
            ...desktopSidebarProps,
            onEditCollaborator: openRoomSettings,
            onOpenApi: collectionOpenProviderSettings,
            collapsed: effectiveDesktopSidebarCollapsed,
            onToggleCollapsed: toggleDesktopSidebarCollapsed,
            onOpenHome: () => onHomeOpenChange(true)
          }}
        >
          {roleHeader}
          {worldStack}
          {activeWorld === 'chat' ? (
            <button
              type="button"
              className="conflux-quick-settings-desktop-trigger"
              onClick={() => openRoomSettings()}
              aria-label="打开右侧房间设置"
              aria-haspopup="dialog"
              title="房间设置"
            >
              <Icon name="settings" size={19} />
            </button>
          ) : null}
        </DesktopAppShellFrame>
      ) : (
        <MobileAppShellFrame
          chatHubOpen={showChatHub}
          sidebarProps={{ ...desktopSidebarProps, onEditCollaborator: openRoomSettings, onOpenApi: collectionOpenProviderSettings, onOpenHome: () => onHomeOpenChange(true) }}
          topbarProps={{
            ...topbarProps,
            actions: {
              ...mobileTopbarActions,
              onOpenConversationList: activeWorld === 'chat' ? () => setChatHubOpen(true) : undefined,
              onOpenQuickSettings: () => openRoomSettings()
            }
          }}
        >
          {roleHeader}
          {worldStack}
          {showChatHub ? (
            <div className="conflux-chat-hub">
              <DesktopAppSidebar
                {...desktopSidebarProps}
                onEditCollaborator={openRoomSettings}
                presentation="hub"
                contactUnreadIds={contactUnreadIds}
                initialTab="library"
                collapsed={false}
                onToggleCollapsed={() => {}}
                conversations={desktopSidebarProps.conversations}
                onBackToChat={() => onHomeOpenChange(true)}
                onOpenConversation={(id, messageId) => {
                  desktopSidebarProps.onOpenConversation(id, messageId);
                  setChatHubOpen(false);
                }}
                onSelectCollaborator={(id) => {
                  if (!id) return;
                  desktopSidebarProps.onSelectCollaborator(id);
                  setChatHubOpen(false);
                }}
                onCreateConversationForCollaborator={(id) => {
                  desktopSidebarProps.onCreateConversationForCollaborator?.(id);
                  setChatHubOpen(false);
                }}
                onCreateCustomCollaborator={desktopSidebarProps.onCreateCustomCollaborator}
              />
            </div>
          ) : null}
        </MobileAppShellFrame>
      )}

      {useBottomNavigation ? (
        <MobileBottomNavigation
          kekeTabs={kekeOriginalActive}
          activeWorld={activeWorld}
          collectionShelf={topbarProps.state.collectionShelf}
          homeOpen={homeOpen}
          settingsOpen={topbarProps.state.menuOpen}
          onOpenChat={() => {
            if (activeWorld !== 'chat') openChatList();
            setChatHubOpen(true);
            onHomeOpenChange(false);
          }}
          onOpenGroup={() => {
            if (activeWorld !== 'group') desktopSidebarProps.onOpenGroupWorld();
            onHomeOpenChange(false);
          }}
          onOpenHome={() => onHomeOpenChange(true)}
          onOpenArchive={() => {
            if (activeWorld !== 'collection' || topbarProps.state.collectionShelf !== 'album') {
              desktopSidebarProps.onSelectShelf('album');
            }
            onHomeOpenChange(false);
          }}
          onOpenWorkshop={() => {
            if (activeWorld !== 'collection' || !['project', 'code', 'image'].includes(topbarProps.state.collectionShelf)) {
              desktopSidebarProps.onSelectShelf('project');
            }
            onHomeOpenChange(false);
          }}
          onOpenSettings={() => {
            onHomeOpenChange(false);
            topbarProps.actions.onOpenSettings();
          }}
        />
      ) : null}

      <AppReplyNotificationStack {...replyNotificationProps} onOpen={(notification) => {
          setChatHubOpen(false);
          replyNotificationProps.onOpen(notification);
        }} />
      <PersistenceReadFailureNotice
        notice={persistenceReadFailureNotice}
        onRetry={onRetryPersistenceReadFailure}
        onOpenBackup={onOpenBackupFromReadFailure}
      />
      <ConfluxQuickSettingsDrawer
        open={quickSettingsOpen && !homeOpen && activeWorld === 'chat'}
        onClose={closeRoomSettings}
        provider={overlaysProps.api}
        onOpenApi={collectionOpenProviderSettings}
        onOpenMenu={openQuickMenuPage}
        onDeleteCollaborator={collectionDeleteCollaborator}
        currentPersona={roomSettingsPersona}
      />
      <AppShellOverlays {...overlaysProps} />
    </main>
  );
}
