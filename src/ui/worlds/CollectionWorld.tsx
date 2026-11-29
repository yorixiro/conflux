import { useEffect, useMemo, useState } from 'react';
import { runSelectionAction } from '../haptics';
import { useCollectionWorldController } from '../../app/collection/useCollectionWorldController';
import { CollaboratorScopeStrip } from '../collection/grid/CollaboratorScopeStrip';
import { CollectionFloatingCreateAction } from '../collection/grid/CollectionFloatingCreateAction';
import { CollectionShelfTabs } from '../collection/grid/CollectionShelfTabs';
import { buildVisibleCollectionShelfNavItems } from '../collection/grid/collectionShelfNav';
import { DialogueCollectionShelf } from '../collection/grid/DialogueCollectionShelf';
import { CollaboratorInfoShelf, type CollaboratorInfoPageRequest } from '../collection/info/CollaboratorInfoShelf';
import { ImageCollectionShelf } from '../collection/images/ImageCollectionShelf';
import { HeartstringHub } from '../collection/heartstring/HeartstringHub';
import { CodeProjectCollectionShelfPages } from './collection/CodeProjectCollectionShelfPages';
import { useI18n } from '../../i18n';
import { Icon } from '../Icon';

type CollectionWorldProps = {
  infoPageRequest?: CollaboratorInfoPageRequest | null;
  searchOpen: boolean;
  onToggleSearch?: () => void;
  collaboratorSwitchOpen: boolean;
  onCollaboratorSwitchOpenChange: (open: boolean) => void;
  onOpenSettings: () => void;
  onDeleteCollaborator: (collaboratorId: string) => void;
  infoFullscreenOpen: boolean;
  onInfoFullscreenOpenChange: (open: boolean) => void;
  onDetailOpenChange: (open: boolean) => void;
  onOpenCollaboratorBuilderForCreate: () => void;
  onCreateCustomCollaborator: () => void;
  onBackToChat: () => void;
  onOpenProviderSettings: () => void;
  onOpenDesktopLocalSettings: () => void;
  sectionNavigation?: boolean;
};

export function CollectionWorld({
  infoPageRequest,
  searchOpen,
  onToggleSearch,
  collaboratorSwitchOpen,
  onCollaboratorSwitchOpenChange,
  onOpenSettings,
  onDeleteCollaborator,
  infoFullscreenOpen,
  onInfoFullscreenOpenChange,
  onDetailOpenChange,
  onOpenCollaboratorBuilderForCreate,
  onCreateCustomCollaborator,
  onBackToChat,
  onOpenProviderSettings,
  onOpenDesktopLocalSettings,
  sectionNavigation = false
}: CollectionWorldProps) {
  const { t } = useI18n();
  const controller = useCollectionWorldController({
    confirm: (message) => window.confirm(message),
    alert: (message) => window.alert(message),
    downloadFile: (blob, fileName) => {
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      anchor.click();
      window.URL.revokeObjectURL(url);
    }
  });
  const visibleShelfItems = useMemo(
    () =>
      buildVisibleCollectionShelfNavItems(
        {
          dialogue: false,
          album: true,
          info: true,
          code: true,
          project: true,
          image: true
        },
        t
      ),
    [t]
  );
  const visibleShelfSet = useMemo(
    () => new Set(visibleShelfItems.map((item) => item.shelf)),
    [visibleShelfItems]
  );
  const [floatingActionHost, setFloatingActionHost] = useState<HTMLDivElement | null>(null);
  const activeShelf = controller.collectionShelf;
  const setCollectionShelf = controller.setCollectionShelf;
  const archiveShelfActive = activeShelf === 'info' || activeShelf === 'album';
  const sectionNavItems = visibleShelfItems.filter((item) => (
    archiveShelfActive
      ? item.shelf === 'album'
      : item.shelf === 'project' || item.shelf === 'code' || item.shelf === 'image'
  ));
  const selectShelf = (shelf: typeof activeShelf) => {
    setCollectionShelf(shelf);
    if (shelf === 'info' && controller.isAggregateScope && controller.personas.length > 0) {
      onCollaboratorSwitchOpenChange(true);
    }
  };
  useEffect(() => {
    if (visibleShelfSet.has(activeShelf)) return;
    setCollectionShelf('album');
  }, [activeShelf, setCollectionShelf, visibleShelfItems, visibleShelfSet]);

  useEffect(() => {
    onDetailOpenChange(controller.collectionShelf === 'code' && controller.codeWorkshopOpen);
  }, [controller.codeWorkshopOpen, controller.collectionShelf, onDetailOpenChange]);

  useEffect(() => () => onDetailOpenChange(false), [onDetailOpenChange]);

  useEffect(() => {
    if (infoFullscreenOpen) {
      onInfoFullscreenOpenChange(false);
    }
  }, [infoFullscreenOpen, onInfoFullscreenOpenChange]);

  return (
    <section className={`world world-collection ${activeShelf === 'album' ? 'world-heartstring' : ''} ${controller.collectionShelf === 'code' && controller.codeWorkshopOpen ? 'collection-world-workshop-open' : ''}`}>
      <CollaboratorScopeStrip
        open={collaboratorSwitchOpen}
        personas={controller.personas}
        conversationCounts={controller.collaboratorConversationCounts}
        collaboratorScopeId={controller.collaboratorScopeId}
        onSelectCollaboratorScope={controller.onSelectCollaboratorScope}
        onOpenGroupWorld={controller.onOpenGroupWorld}
        onToggleCollaboratorPinned={controller.onCollaboratorPinToggle}
        onClose={() => onCollaboratorSwitchOpenChange(false)}
        onCreateFromBuilder={onOpenCollaboratorBuilderForCreate}
        onCreateCustomCollaborator={onCreateCustomCollaborator}
        onOpenSettings={onOpenSettings}
      />

      <div className={`surface-motion-local-stage collection-shelf-stage ${searchOpen ? 'collection-shelf-stage--controls-open' : ''}`}>
        {sectionNavigation && activeShelf !== 'info' && activeShelf !== 'album' ? (
          <nav className="conflux-collection-section-nav" aria-label={archiveShelfActive ? '心弦分类' : '工坊分类'}>
            {sectionNavItems.map((item) => (
              <button
                key={item.shelf}
                type="button"
                aria-current={activeShelf === item.shelf ? 'page' : undefined}
                onClick={() => selectShelf(item.shelf)}
              >
                {item.shelf === 'info' ? '角色资料' : item.shelf === 'dialogue' ? '对话档案' : item.shelf === 'album' ? '收藏册'
                  : item.shelf === 'project' ? '项目' : item.shelf === 'code' ? '代码卡片' : '图片素材'}
              </button>
            ))}
          </nav>
        ) : null}
        {activeShelf !== 'info' && activeShelf !== 'album' ? (
          <div className="conflux-workshop-toolbar">
            <select aria-label="工坊角色" value={controller.collaboratorScopeId ?? ''}
              onChange={(event) => {
                controller.onSelectCollaboratorScope(event.target.value || null);
                setCollectionShelf(activeShelf);
              }}>
              <option value="">全部角色</option>
              {controller.personas.map(persona => <option key={persona.id} value={persona.id}>{persona.name}</option>)}
            </select>
            {onToggleSearch ? <button type="button" className="conflux-workshop-search"
              aria-label="搜索工坊" aria-expanded={searchOpen} onClick={onToggleSearch}>
              <Icon name="search" size={20} />
            </button> : null}
          </div>
        ) : null}
        {searchOpen && activeShelf !== 'info' && activeShelf !== 'album' ? (
          <div className="collection-shelf-controls">
              <div className="search-wrap">
                <input
                  className="search-input"
                  value={controller.searchTerm}
                  onChange={(event) => controller.setSearchTerm(event.target.value)}
                  placeholder={
                    controller.collectionShelf === 'code'
                      ? t('collection.world.searchCode')
                      : controller.collectionShelf === 'project'
                        ? t('collection.world.searchProject')
                        : controller.collectionShelf === 'album'
                          ? '搜索收藏照片'
                        : controller.collectionShelf === 'image'
                          ? t('collection.world.searchImage')
                          : t('collection.world.searchDialogue')
                  }
                />
                {controller.collectionShelf === 'code' && controller.codeSearchTagSuggestions.length > 0 ? (
                  <div className="collection-search-suggestions" aria-label={t('collection.world.searchSuggestionsAria')}>
                    {controller.codeSearchTagSuggestions.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        className="chip collection-search-suggestion"
                        onClick={(event) => {
                          runSelectionAction(() => controller.setSearchTerm(tag), { element: event.currentTarget });
                        }}
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
          </div>
        ) : null}

        {!controller.ready ? (
          <div className="empty-state-floating collection-loading-state">
            <p className="empty-state-title">{t('collection.world.loadingRooms')}</p>
          </div>
        ) : (
          <div
            className="collection-shelf-rail"
            aria-label={t('collection.world.roomViewAria')}
          >
            {visibleShelfSet.has('info') && activeShelf === 'info' ? (
            <div
              className="collection-shelf-page collection-shelf-page--info collection-shelf-page--active"
              data-shelf-page="info"
            >
              <div className="collection-shelf-page-body collection-shelf-page-body--info">
                <CollaboratorInfoShelf
                  pageRequest={infoPageRequest}
                  isAggregateScope={controller.isAggregateScope}
                  currentCollaboratorId={controller.currentCollaboratorId}
                  currentCollaborator={controller.currentCollaborator}
                  fullscreenOpen={false}
                  showChatAvatars={controller.showChatAvatars}
                  providers={controller.providers}
                  activeProviderId={controller.activeProviderId}
                  mcpServers={controller.mcpServers}
                  mcpToolTimeoutSeconds={controller.mcpToolTimeoutSeconds}
                  onUpdateCollaborator={controller.onUpdateCurrentCollaborator}
                  onBackToChat={onBackToChat}
                  onDeleteCollaborator={onDeleteCollaborator}
                  onSelectCollaboratorAvatar={controller.onSelectCurrentCollaboratorAvatar}
                  onCreateCustomCollaborator={onCreateCustomCollaborator}
                  onChooseCollaborator={() => onCollaboratorSwitchOpenChange(true)}
                  onOpenProviderSettings={onOpenProviderSettings}
                  onUpdateProvider={controller.onUpdateProvider}
                  onCreateMcpServer={controller.onCreateMcpServer}
                  onUpdateMcpServer={controller.onUpdateMcpServer}
                />
              </div>
            </div>
            ) : null}

            {visibleShelfSet.has('dialogue') && activeShelf === 'dialogue' ? (
            <div
              className="collection-shelf-page collection-shelf-page--dialogue collection-shelf-page--active"
              data-shelf-page="dialogue"
            >
              <div className="collection-shelf-page-body">
                <DialogueCollectionShelf
                  cardsExpanded={searchOpen}
                  conversations={controller.filteredConversations}
                  conversationMessageSearchIndex={controller.conversationMessageSearchIndex}
                  personas={controller.personas}
                  roomProjects={controller.roomProjects}
                  activeConversationId={controller.activeConversationId}
                  editingConversationId={controller.editingConversationId}
                  conversationTitleDraft={controller.conversationTitleDraft}
                  exportingConversationArchive={controller.exportingConversationArchive}
                  onConversationTitleDraftChange={controller.onConversationTitleDraftChange}
                  onStartConversationRename={controller.onStartConversationRename}
                  onCommitConversationRename={controller.onCommitConversationRename}
                  onCancelConversationRename={controller.onCancelConversationRename}
                  onConversationPinToggle={controller.onConversationPinToggle}
                  onConversationDelete={controller.onConversationDelete}
                  onOpenConversation={controller.onOpenConversation}
                  onOpenConversationMessage={controller.onOpenConversationMessage}
                  onExportConversationArchive={controller.onExportConversationArchive}
                />
              </div>
            </div>
            ) : null}

            {visibleShelfSet.has('album') && activeShelf === 'album' ? (
              <div className="collection-shelf-page collection-shelf-page--album collection-shelf-page--active" data-shelf-page="album">
                <div className="collection-shelf-page-body">
                  <HeartstringHub />
                </div>
              </div>
            ) : null}

            {(activeShelf === 'code' || activeShelf === 'project') && visibleShelfSet.has(activeShelf) ? (
              <CodeProjectCollectionShelfPages
                activeShelf={activeShelf}
                searchOpen={searchOpen}
                searchTerm={controller.searchTerm}
                onWorkshopOpenChange={controller.setCodeWorkshopOpen}
                onOpenCardsShelf={() => controller.setCollectionShelf('code')}
                onOpenDesktopLocalSettings={onOpenDesktopLocalSettings}
              />
            ) : null}

            {visibleShelfSet.has('image') && activeShelf === 'image' ? (
            <div
              className="collection-shelf-page collection-shelf-page--image collection-shelf-page--active"
              data-shelf-page="image"
            >
              <div className="collection-shelf-page-body">
                <ImageCollectionShelf
                  cardsExpanded={searchOpen}
                  searchTerm={controller.searchTerm}
                  isAggregateScope={controller.isAggregateScope}
                  floatingActionHost={floatingActionHost}
                />
              </div>
            </div>
            ) : null}
          </div>
        )}
        <div ref={setFloatingActionHost} className="collection-floating-action-host" />
        {controller.ready && activeShelf === 'dialogue' ? (
          <CollectionFloatingCreateAction
            label={t('collection.world.newConversation')}
            onPress={controller.onCreateConversation}
          />
        ) : null}
        {!sectionNavigation && activeShelf !== 'info' && activeShelf !== 'album' ? (
          <CollectionShelfTabs
            collectionShelf={controller.collectionShelf}
            navItems={visibleShelfItems.filter(item => item.shelf !== 'info')}
            onSetCollectionShelf={setCollectionShelf}
          />
        ) : null}
      </div>
    </section>
  );
}
