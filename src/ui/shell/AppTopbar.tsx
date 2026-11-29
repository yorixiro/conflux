import { useEffect, useRef, useState } from 'react';
import {
  getRunCodeSandboxProfile,
  lockRunCodeSandbox,
  unlockRunCodeSandbox
} from '../../infrastructure/runCodeSandboxMode';
import type { ActiveThemePreview } from '../../stores/spaceStore';
import type { CollectionShelf, Persona, World } from '../../types/domain';
import { Icon } from '../Icon';
import { PersonaAvatar } from '../collaborator/PersonaAvatar';
import { runSelectionAction } from '../haptics';
import { WorldAnchor } from './WorldAnchor';
import { useI18n } from '../../i18n';
import { useSpaceStore } from '../../stores/spaceStore';
import { mountKekeHeader } from '../keke-original/kekeRuntime';
import '../app-shell/KekeOriginalChrome.css';

export type AppTopbarState = {
  activeWorld: World;
  title: string;
  titleTone: 'brand' | 'collaborator';
  isAggregateCollectionScope: boolean;
  worldLabel: string;
  worldDetail: string | null;
  showWorldLabel: boolean;
  showShell: boolean;
  showTitle: boolean;
  collaboratorSwitchOpen: boolean;
  collectionShelf: CollectionShelf;
  searchOpen: boolean;
  collectionInfoFullscreenOpen: boolean;
  menuOpen: boolean;
  activeThemePreview: ActiveThemePreview;
};

export type AppTopbarActions = {
  onToggleWorld: () => void;
  onOpenHome?: () => void;
  onOpenConversationList?: () => void;
  onOpenSidebar?: () => void;
  onToggleCollaboratorSwitch: () => void;
  onCreateConversation: () => void;
  onToggleSearch: () => void;
  onOpenCollectionInfoFullscreen: () => void;
  onToggleMenu: () => void;
  onOpenSettings: () => void;
  onOpenQuickSettings?: () => void;
  onOpenPreviewChat: () => void;
};

export type AppTopbarProps = {
  state: AppTopbarState;
  actions: AppTopbarActions;
  chatCollaborator?: Persona | null;
};

export function AppTopbar({
  state,
  actions,
  chatCollaborator
}: AppTopbarProps) {
  const { t } = useI18n();
  const kekePreset = useSpaceStore((space) => space.theme.activePresetId);
  const showKekeChrome = state.activeWorld === 'chat' && (kekePreset === 'keke-doodle' || kekePreset === 'keke-pois');
  useEffect(() => {
    if (!showKekeChrome) return undefined;
    const hd = document.querySelector<HTMLElement>('header.keke-original-topbar');
    return mountKekeHeader(hd, document.querySelector('#chat .world-chat'), hd?.querySelector('.keke-original-header-avatar'));
  }, [showKekeChrome]);
  const [brandSpinning, setBrandSpinning] = useState(false);
  const spinResetTimeoutRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (spinResetTimeoutRef.current !== null) {
        window.clearTimeout(spinResetTimeoutRef.current);
      }
    },
    []
  );

  const handleToggleWorld = (trigger: HTMLElement | null) => {
    void trigger;
    if (spinResetTimeoutRef.current !== null) {
      window.clearTimeout(spinResetTimeoutRef.current);
    }
    setBrandSpinning(false);
    window.requestAnimationFrame(() => {
      setBrandSpinning(true);
      spinResetTimeoutRef.current = window.setTimeout(() => {
        setBrandSpinning(false);
        spinResetTimeoutRef.current = null;
      }, 380);
    });
    actions.onToggleWorld();
  };

  const handleSelectionAction = (action: () => void, trigger: EventTarget | null) => {
    runSelectionAction(action, { element: trigger });
  };
  const handleSecretSandboxPrompt = () => {
    const currentProfile = getRunCodeSandboxProfile();
    const value = window.prompt(
      currentProfile === 'experimental'
        ? t('topbar.secretPromptExperimental')
        : t('topbar.secretPromptLocked'),
      ''
    );
    if (value === null) return;

    const trimmed = value.trim();
    if (!trimmed && currentProfile !== 'safe') {
      if (lockRunCodeSandbox()) {
        window.alert(t('topbar.sandboxLocked'));
      }
      return;
    }

    const nextProfile = unlockRunCodeSandbox(trimmed);
    if (nextProfile === 'experimental') {
      window.alert(t('topbar.sandboxUnlocked'));
      return;
    }

    window.alert(t('topbar.secretWrong'));
  };
  const collectionCardsEditable = state.activeWorld === 'collection'
    && (state.collectionShelf === 'code' || state.collectionShelf === 'dialogue' || state.collectionShelf === 'image');
  const canOpenCollectionSearch = state.activeWorld === 'collection' && state.collectionShelf !== 'info';
  const canOpenCollectionInfoSettings = state.activeWorld === 'collection' && state.collectionShelf === 'info';
  const collectionSearchTitle = collectionCardsEditable ? t('common.editOrSearch') : t('common.search');
  const collectionSearchLabel = collectionSearchTitle;
  const collectionSearchIcon = collectionCardsEditable ? 'editList' : 'search';
  const showCollaboratorGate = state.activeWorld === 'collection';
  const showChatNavigation = state.activeWorld === 'chat' && (actions.onOpenHome || actions.onOpenConversationList || actions.onOpenSidebar);

  if (!state.showShell || (state.activeWorld === 'collection' && state.collectionShelf === 'album')) {
    return null;
  }

  return (
    <header className={`topbar chat-topbar-shell topbar--mirrored topbar--centered-context ${showChatNavigation ? 'topbar--chat-navigation' : ''} ${showKekeChrome ? 'keke-original-topbar' : ''}`}>
      <div className="topbar-surface">
        <div className="topbar-main">
          {showChatNavigation ? (
            <div className="topbar-actions topbar-actions--leading">
              {actions.onOpenConversationList ? (
                <button type="button" className="action-btn icon-btn topbar-back-btn"
                  onClick={(event) => handleSelectionAction(actions.onOpenConversationList!, event.currentTarget)}
                  title="返回对话列表" aria-label="返回对话列表">
                  <Icon name="chevron" size={18} />
                </button>
              ) : null}
              {actions.onOpenHome ? (
                <button type="button" className="action-btn icon-btn topbar-back-btn"
                  onClick={(event) => handleSelectionAction(actions.onOpenHome!, event.currentTarget)}
                  title="返回首页" aria-label="返回首页">
                  <Icon name="chevron" size={18} />
                </button>
              ) : null}
              {actions.onOpenSidebar ? (
                <button type="button" className="action-btn icon-btn"
                  onClick={actions.onOpenSidebar} title="查看当前 AI 资料与日历"
                  aria-label="查看当前 AI 资料与日历" aria-haspopup="dialog">
                  {showKekeChrome ? <span className="keke-original-header-avatar" aria-hidden="true">克</span> : chatCollaborator ? (
                    <PersonaAvatar role="assistant" seed={chatCollaborator.id}
                      assetId={chatCollaborator.assistantAvatarAssetId}
                      iconId={chatCollaborator.assistantAvatarIconId}
                      shape={chatCollaborator.assistantAvatarShape} size={28} />
                  ) : <Icon name="persona" size={19} />}
                </button>
              ) : null}
            </div>
          ) : null}
          <WorldAnchor
            activeWorld={state.activeWorld}
            title={state.title}
            titleTone={state.titleTone}
            aggregateCollectionScope={state.isAggregateCollectionScope}
            worldLabel={state.worldLabel}
            worldDetail={state.worldDetail}
            showWorldLabel={state.showWorldLabel}
            showTitle={state.showTitle}
            spinning={brandSpinning}
            onToggleWorld={handleToggleWorld}
            onSecretLongPress={handleSecretSandboxPrompt}
            switchLabel={t('topbar.switchRoom')}
          />

          {showCollaboratorGate ? (
            <div className="topbar-actions topbar-actions--leading">
              <button
                type="button"
                className={`action-btn icon-btn collaborator-gate-btn ${state.collaboratorSwitchOpen ? 'active' : ''}`}
                title={t('topbar.switchCollaboratorSpace')}
                aria-label={t('topbar.switchCollaboratorSpace')}
                aria-expanded={state.collaboratorSwitchOpen}
                onClick={(event) => handleSelectionAction(actions.onToggleCollaboratorSwitch, event.currentTarget)}
              >
                <Icon name="drawerGate" size={19} />
              </button>
            </div>
          ) : null}

          <div className="topbar-actions">
            {actions.onOpenHome && state.activeWorld !== 'chat' ? (
              <button
                type="button"
                className="action-btn icon-btn"
                onClick={(event) => handleSelectionAction(actions.onOpenHome!, event.currentTarget)}
                title="回到 Conflux 首页"
                aria-label="返回首页"
              >
                <Icon name="navWorkspace" size={18} />
              </button>
            ) : null}
            {canOpenCollectionInfoSettings && (
              <button
                type="button"
                className={`action-btn icon-btn topbar-settings-btn ${state.menuOpen ? 'active' : ''}`}
                title={t('common.settings')}
                aria-label={t('common.settings')}
                onClick={(event) => handleSelectionAction(actions.onOpenSettings, event.currentTarget)}
              >
                <Icon name="settings" size={18} />
              </button>
            )}

            {state.activeWorld === 'chat' && (
              <>
                <button
                  type="button"
                  className="action-btn icon-btn topbar-new-chat-btn"
                  onClick={(event) => handleSelectionAction(actions.onCreateConversation, event.currentTarget)}
                  title={t('common.newConversation')}
                  aria-label={t('common.newConversation')}
                >
                  <Icon name="plus" size={18} />
                </button>
                {actions.onOpenQuickSettings ? (
                  <button
                    type="button"
                    className="action-btn icon-btn topbar-quick-settings-btn"
                    onClick={actions.onOpenQuickSettings}
                    title="快捷设置"
                    aria-label="打开右侧快捷设置"
                    aria-haspopup="dialog"
                  >
                    <Icon name="settings" size={18} />
                  </button>
                ) : null}
              </>
            )}

            {canOpenCollectionSearch && (
              <button type="button" className={`action-btn icon-btn ${state.searchOpen ? 'active' : ''}`} title={collectionSearchTitle} aria-label={collectionSearchLabel} onClick={(event) => handleSelectionAction(actions.onToggleSearch, event.currentTarget)}>
                <Icon name={collectionSearchIcon} size={19} />
              </button>
            )}
          </div>
        </div>
      </div>

      {state.activeThemePreview && (
        <button type="button" className="preview-banner-trigger" onClick={(event) => handleSelectionAction(actions.onOpenPreviewChat, event.currentTarget)}>
          <span className="preview-banner-dot" />
          <span>{t('topbar.previewActive')}</span>
        </button>
      )}
    </header>
  );
}
