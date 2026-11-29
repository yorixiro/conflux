import { Fragment, useEffect, useRef, useState, type PointerEvent } from 'react';
import type { CollectionShelf, Conversation, Persona, World } from '../../types/domain';
import type { ConversationCardSummary } from '../../app/collection/conversationCardSummary';
import { Icon } from '../Icon';
import { ChatContactList } from './ChatContactList';
import type { AppReplyNotification } from '../../stores/spaceStoreTypes';
import { useConversationLibrarySearch } from './useConversationLibrarySearch';
import './ConfluxSidebar.css';
import { PersonaAvatar } from '../collaborator/PersonaAvatar';
import { collectionRelativeDateLabel } from '../collection/collectionUtils';
import { useI18n } from '../../i18n';
import { SidebarCalendar } from './SidebarCalendar';

export type DesktopAppSidebarShelfItem = {
  shelf: CollectionShelf;
  label: string;
};

export type DesktopAppSidebarProps = {
  presentation?: 'sidebar' | 'hub' | 'profile';
  onBackToChat?: () => void;
  onCloseDrawer?: () => void;
  initialTab?: 'profile' | 'library';
  activeWorld: World;
  activeConversationId: string | null;
  collectionShelf: CollectionShelf;
  collaboratorScopeId: string | null;
  currentCollaborator: Persona | null;
  chatCollaborator: Persona | null;
  collaborators: Persona[];
  conversations: ConversationCardSummary[];
  contactSummaries?: ConversationCardSummary[];
  contactConversations?: Conversation[];
  contactLoadedIds?: string[];
  contactUnreadIds?: readonly string[];
  contactNotifications?: AppReplyNotification[];
  shelfItems: DesktopAppSidebarShelfItem[];
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onOpenHome?: () => void;
  onSelectCollaborator: (collaboratorId: string | null) => void;
  onCreateCustomCollaborator: () => void;
  onCreateCollaboratorFromBuilder: () => void;
  onEditCollaborator: (collaboratorId?: string) => void;
  onSelectShelf: (shelf: CollectionShelf) => void;
  onOpenConversation: (conversationId: string, messageId?: string) => void;
  onRenameConversation: (conversationId: string, title: string) => void;
  onToggleConversationPinned: (conversationId: string) => void;
  onDeleteConversation: (conversationId: string, title: string) => void;
  onCreateConversation: () => void;
  onCreateConversationForCollaborator?: (collaboratorId: string) => void;
  onOpenGroupWorld: () => void;
  onOpenSettings: () => void;
  onOpenApi?: () => void;
};

function sortSidebarConversations(conversations: ConversationCardSummary[]) {
  return [...conversations].sort((left, right) => {
    if (left.pinnedAt && right.pinnedAt) return right.pinnedAt - left.pinnedAt;
    if (left.pinnedAt) return -1;
    if (right.pinnedAt) return 1;
    return right.updatedAt - left.updatedAt;
  });
}

export function DesktopAppSidebar({
  presentation = 'sidebar',
  initialTab = 'library',
  onCloseDrawer,
  activeWorld,
  activeConversationId,
  collectionShelf,
  collaboratorScopeId,
  currentCollaborator,
  chatCollaborator,
  collaborators,
  conversations,
  contactSummaries,
  contactConversations,
  contactLoadedIds,
  contactUnreadIds,
  contactNotifications,
  shelfItems,
  collapsed,
  onToggleCollapsed,
  onOpenHome,
  onSelectCollaborator,
  onCreateCustomCollaborator,
  onCreateCollaboratorFromBuilder,
  onEditCollaborator,
  onSelectShelf,
  onOpenConversation,
  onRenameConversation,
  onToggleConversationPinned,
  onDeleteConversation,
  onCreateConversation,
  onCreateConversationForCollaborator,
  onOpenGroupWorld,
  onOpenSettings,
  onOpenApi
}: DesktopAppSidebarProps) {
  const { language, t } = useI18n();
  const [sidebarTab, setSidebarTab] = useState<'profile' | 'library'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const librarySearch = useConversationLibrarySearch(conversations, sidebarTab === 'library' ? searchQuery : '');
  const [actionMenuConversationId, setActionMenuConversationId] = useState<string | null>(null);
  const [editingConversationId, setEditingConversationId] = useState<string | null>(null);
  const [conversationTitleDraft, setConversationTitleDraft] = useState('');
  const longPressTimerRef = useRef<number | null>(null);
  const suppressNextThreadClickRef = useRef(false);
  const sortedConversations = sortSidebarConversations(librarySearch.results);
  const profileName = chatCollaborator?.name.trim() || '尚未选择聊天角色';

  useEffect(() => {
    const liveConversationIds = new Set(conversations.map((conversation) => conversation.id));
    if (actionMenuConversationId && !liveConversationIds.has(actionMenuConversationId)) {
      setActionMenuConversationId(null);
    }
    if (editingConversationId && !liveConversationIds.has(editingConversationId)) {
      setEditingConversationId(null);
      setConversationTitleDraft('');
    }
  }, [actionMenuConversationId, conversations, editingConversationId]);

  useEffect(() => () => { if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current); }, []);

  const clearLongPress = () => {
    if (longPressTimerRef.current === null) return;
    window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = null;
  };

  const openConversationMenu = (conversationId: string) => {
    setActionMenuConversationId((current) => (current === conversationId ? null : conversationId));
  };
  const beginConversationRename = (conversation: ConversationCardSummary) => {
    setActionMenuConversationId(conversation.id);
    setEditingConversationId(conversation.id);
    setConversationTitleDraft(conversation.title);
  };
  const commitConversationRename = (conversationId: string) => {
    const nextTitle = conversationTitleDraft.trim();
    if (!nextTitle) return;
    onRenameConversation(conversationId, nextTitle);
    setEditingConversationId(null);
    setConversationTitleDraft('');
    setActionMenuConversationId(null);
  };
  const cancelConversationRename = () => {
    setEditingConversationId(null);
    setConversationTitleDraft('');
  };
  const handleConversationDelete = (conversation: ConversationCardSummary) => {
    onDeleteConversation(conversation.id, conversation.title);
    setActionMenuConversationId(null);
    if (editingConversationId === conversation.id) {
      setEditingConversationId(null);
      setConversationTitleDraft('');
    }
  };
  const handleThreadPointerDown = (event: PointerEvent, conversationId: string) => {
    clearLongPress();
    if (event.pointerType === 'mouse') return;
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      suppressNextThreadClickRef.current = true;
      setActionMenuConversationId(conversationId);
    }, 520);
  };
  const handleThreadPointerEnd = () => {
    clearLongPress();
  };

  // Boolean aliases keep the existing presentation branches without impossible literal comparisons.
  const rolePicker = presentation === 'hub' ? (
    <ChatContactList
      collaborators={collaborators}
      summaries={contactSummaries ?? conversations}
      sourceConversations={contactConversations}
      loadedIds={contactLoadedIds}
      unreadIds={contactUnreadIds}
      notifications={contactNotifications}
      onOpenConversation={onOpenConversation}
      onSelectCollaborator={onSelectCollaborator}
      onCreateCustomCollaborator={onCreateCustomCollaborator}
      onCreateCollaboratorFromBuilder={onCreateCollaboratorFromBuilder}
      onCreateConversationForCollaborator={onCreateConversationForCollaborator}
      onEditCollaborator={onEditCollaborator}
    />
  ) : null;

  return (
    <aside className={`desktop-app-sidebar ${collapsed ? 'collapsed' : ''} ${presentation === 'hub' ? 'conflux-conversation-hub' : ''} ${onCloseDrawer ? 'conflux-chat-drawer-sidebar' : ''}`} aria-label={presentation === 'hub' ? '对话与 AI 通讯录' : presentation === 'profile' ? '当前 AI 资料' : t('desktop.navLabel')}>
      {onCloseDrawer ? (
        <header className="conflux-drawer-heading">
          {sidebarTab === 'library' ? <strong>{profileName}</strong> : null}
          <button type="button" className="conflux-sidebar-profile-close" onClick={onCloseDrawer} aria-label="关闭聊天侧栏" title="关闭">
            <Icon name="x" size={20} />
          </button>
        </header>
      ) : null}
      {presentation === 'sidebar' && !onCloseDrawer ? <div className="desktop-app-sidebar-topline">
        <button
          type="button"
          className="desktop-sidebar-collapse-toggle"
          onClick={() => {
            onToggleCollapsed();
          }}
          aria-label={collapsed ? t('desktop.expandSidebar') : t('desktop.collapseSidebar')}
          title={collapsed ? t('desktop.expandSidebarTitle') : t('desktop.collapseSidebarTitle')}
          aria-pressed={collapsed}
        >
          <Icon name="sidebar" size={17} />
        </button>
        {onOpenHome ? (
          <button
            type="button"
            className="desktop-sidebar-collapse-toggle"
            onClick={onOpenHome}
            aria-label="回到 Conflux 首页"
            title="返回首页"
          >
            <Icon name="navWorkspace" size={17} />
          </button>
        ) : null}
      </div> : null}

      {presentation === 'sidebar' ? <div className="conflux-sidebar-tabs" role="tablist" aria-label="侧栏内容">
        <button type="button" id="conflux-profile-tab" role="tab" aria-selected={sidebarTab === 'profile'} aria-controls="conflux-profile-panel" onClick={() => setSidebarTab('profile')}>个人资料</button>
        <button type="button" id="conflux-library-tab" role="tab" aria-selected={sidebarTab === 'library'} aria-controls="conflux-library-panel" onClick={() => setSidebarTab('library')}>对话库</button>
      </div> : null}
      {(presentation === 'profile' || (presentation === 'sidebar' && sidebarTab === 'profile')) ? (
        <section
          id="conflux-profile-panel"
          role="tabpanel"
          aria-label={presentation === 'profile' ? '当前 AI 资料与日历' : undefined}
          aria-labelledby={presentation === 'sidebar' ? 'conflux-profile-tab' : undefined}
          className="conflux-sidebar-panel conflux-sidebar-profile"
        >
          <div className="conflux-profile-heading">
            {chatCollaborator ? (
              <PersonaAvatar role="assistant" seed={chatCollaborator.id}
                assetId={chatCollaborator.assistantAvatarAssetId} iconId={chatCollaborator.assistantAvatarIconId}
                shape={chatCollaborator.assistantAvatarShape} size={56} />
            ) : <Icon name="persona" size={32} />}
            <h2>{profileName}</h2>
          </div>
          <SidebarCalendar />
        </section>
      ) : null}

      {(presentation === 'hub' || (presentation === 'sidebar' && sidebarTab === 'library')) ? (
      <section id="conflux-library-panel" role={presentation === 'hub' ? 'region' : 'tabpanel'} aria-label={presentation === 'hub' ? 'AI 通讯录' : undefined} aria-labelledby={presentation === 'hub' ? undefined : 'conflux-library-tab'} className="desktop-sidebar-section desktop-sidebar-threads conflux-sidebar-panel">
        {rolePicker}
        {presentation !== 'hub' ? <>
        {collapsed ? <button type="button" className="conflux-sidebar-create" onClick={collaborators.length ? onCreateConversation : onCreateCustomCollaborator}
          aria-label={collaborators.length ? '新建对话' : '新建角色'}>
          {collaborators.length ? '新建对话' : '新建角色'}
        </button> : <div className="conflux-library-toolbar">
          <label className="conflux-sidebar-search">
            <Icon name="search" size={17} />
            <input aria-label="搜索聊天记录" type="search" placeholder="搜索对话" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} />
          </label>
          <button type="button" className="conflux-library-new" onClick={collaborators.length ? onCreateConversation : onCreateCustomCollaborator}
            aria-label={collaborators.length ? '新建对话' : '新建角色'} title={collaborators.length ? '新建对话' : '新建角色'}>
            <Icon name="plus" size={20} />
          </button>
        </div>}
        {librarySearch.busy ? <p className="conflux-sidebar-status" role="status">正在搜索聊天记录…</p> : null}
        {librarySearch.failedCount ? <p className="conflux-sidebar-status" role="status">{librarySearch.failedCount} 个对话未能读取，结果可能不完整。<button type="button" onClick={librarySearch.retry}>重试</button></p> : null}
        <div className="desktop-sidebar-thread-list">
          {sortedConversations.length > 0 ? (
            sortedConversations.map((conversation, index) => {
              const active = conversation.id === activeConversationId;
              const menuOpen = actionMenuConversationId === conversation.id;
              const editing = editingConversationId === conversation.id;
              const startsGroup = index === 0 || (!searchQuery.trim() && Boolean(conversation.pinnedAt) !== Boolean(sortedConversations[index - 1].pinnedAt));
              return (
                <Fragment key={conversation.id}>
                  {startsGroup ? <h3 className="desktop-sidebar-section-label">{searchQuery.trim() ? '搜索结果' : conversation.pinnedAt ? '置顶对话' : '对话列表'}</h3> : null}
                <div
                  className={`desktop-sidebar-thread-row ${active ? 'active' : ''} ${conversation.pinnedAt ? 'pinned' : ''} ${menuOpen ? 'menu-open' : ''} ${editing ? 'editing' : ''}`}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    setActionMenuConversationId(conversation.id);
                  }}
                >
                  {editing ? (
                    <div className="desktop-sidebar-thread-edit">
                      <input
                        value={conversationTitleDraft}
                        onChange={(event) => setConversationTitleDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            commitConversationRename(conversation.id);
                          } else if (event.key === 'Escape') {
                            cancelConversationRename();
                          }
                        }}
                        aria-label={t('desktop.renameConversation')}
                        autoFocus
                      />
                      <div className="desktop-sidebar-thread-edit-actions">
                        <button
                          type="button"
                          className="desktop-sidebar-thread-menu-item"
                          onClick={() => commitConversationRename(conversation.id)}
                        >
                          {t('desktop.saveConversationName')}
                        </button>
                        <button
                          type="button"
                          className="desktop-sidebar-thread-menu-item"
                          onClick={cancelConversationRename}
                        >
                          {t('desktop.cancelConversationName')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="desktop-sidebar-thread-body">
                      <button
                        type="button"
                        className="desktop-sidebar-thread"
                        onPointerDown={(event) => handleThreadPointerDown(event, conversation.id)}
                        onPointerMove={handleThreadPointerEnd}
                        onPointerUp={handleThreadPointerEnd}
                        onPointerCancel={handleThreadPointerEnd}
                        onClick={() => {
                          if (suppressNextThreadClickRef.current) {
                            suppressNextThreadClickRef.current = false;
                            return;
                          }
                          onOpenConversation(conversation.id);
                        }}
                      >
                          <span className="desktop-sidebar-thread-title">
                            {conversation.pinnedAt ? <Icon name="polarisStar" size={10} /> : null}
                            <span>{conversation.displayTitle}</span>
                          </span>
                          <span className="desktop-sidebar-thread-meta">
                            {conversation.activeProjectTitle ? (
                              <>
                                <span className="desktop-sidebar-thread-project">{conversation.activeProjectTitle}</span>
                                <span aria-hidden="true"> · </span>
                              </>
                            ) : null}
                            {collectionRelativeDateLabel(conversation.updatedAt, language)}
                          </span>
                      </button>
                      <button
                        type="button"
                        className="desktop-sidebar-thread-more"
                        onClick={(event) => {
                          event.stopPropagation();
                          openConversationMenu(conversation.id);
                        }}
                        aria-label={t('desktop.conversationActions', { title: conversation.displayTitle })}
                        title={t('desktop.conversationActionsTitle')}
                        aria-expanded={menuOpen}
                      >
                        <Icon name="more" size={15} />
                      </button>
                    </div>
                  )}
                  {conversation.searchMatches?.matches[0] ? (
                    <button type="button" className="conflux-sidebar-hit" onClick={() => onOpenConversation(conversation.id, conversation.searchMatches!.matches[0].messageId)}>
                      <span>{conversation.searchMatches.total} 条内容匹配</span>{conversation.searchMatches.matches[0].excerpt}
                    </button>
                  ) : null}
                  {menuOpen && !editing ? (
                    <div className="desktop-sidebar-thread-menu">
                      <button
                        type="button"
                        className="desktop-sidebar-thread-menu-item"
                        onClick={() => {
                          onToggleConversationPinned(conversation.id);
                          setActionMenuConversationId(null);
                        }}
                      >
                        <Icon name="pin" size={13} />
                        <span>{conversation.pinnedAt ? t('desktop.unpinConversation') : t('desktop.pinConversation')}</span>
                      </button>
                      <button
                        type="button"
                        className="desktop-sidebar-thread-menu-item"
                        onClick={() => beginConversationRename(conversation)}
                      >
                        <Icon name="edit" size={13} />
                        <span>{t('desktop.renameConversation')}</span>
                      </button>
                      <button
                        type="button"
                        className="desktop-sidebar-thread-menu-item danger"
                        onClick={() => handleConversationDelete(conversation)}
                      >
                        <Icon name="x" size={13} />
                        <span>{t('desktop.deleteConversation')}</span>
                      </button>
                    </div>
                  ) : null}
                </div>
                </Fragment>
              );
            })
          ) : (
            <div className="conflux-hub-empty">
              <p className="desktop-sidebar-thread-empty">{librarySearch.busy ? '正在读取记录' : searchQuery.trim() ? '没有找到匹配的对话' : t('desktop.noChats')}</p>
            </div>
          )}
        </div>
        </> : null}
      </section>
      ) : null}

      {presentation === 'sidebar' && !onCloseDrawer ? <footer className="desktop-sidebar-footer">
        <button
          type="button"
          className="desktop-sidebar-settings"
          onClick={onOpenSettings}
          aria-label={t('common.settings')}
          title={t('common.settings')}
        >
          <Icon name="settings" size={17} />
          <span>{t('common.settings')}</span>
        </button>

      </footer> : null}
    </aside>
  );
}
