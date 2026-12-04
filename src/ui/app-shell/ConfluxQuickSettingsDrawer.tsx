import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { ApiOverlayProps, MenuOverlayProps, MenuOverlayPage } from '../../app/shell/appShellContracts';
import type { Persona, AvatarDisplaySize, AvatarIconId, AvatarShape } from '../../types/domain';
import type { PersonaUpdatePatch } from '../../app/persona/personaUpdatePatch';
import { createStoredAttachment } from '../../infrastructure/assetStore';
import { usePersonaStore } from '../../stores/personaStore';
import { useRuntimeStore } from '../../stores/runtimeStore';
import { Icon, type IconName } from '../Icon';
import { resolveRoomSettingsSurface, resolveRoomSettingsParent, type RoomPage } from './roomSettingsNavigation';
import './ConfluxQuickSettingsDrawer.css';

const BasicSettingsTab = lazy(() => import('../shell/persona/settings/BasicSettingsTab').then((module) => ({ default: module.BasicSettingsTab })));
const PromptSettingsTab = lazy(() => import('../shell/persona/settings/PromptSettingsTab').then((module) => ({ default: module.PromptSettingsTab })));
const MemorySettingsTab = lazy(() => import('../shell/persona/settings/MemorySettingsTab').then((module) => ({ default: module.MemorySettingsTab })));
const RoomSettingsTab = lazy(() => import('../shell/persona/settings/RoomSettingsTab').then((module) => ({ default: module.RoomSettingsTab })));
const PersonaApiConnectionPanel = lazy(() => import('../shell/persona/settings/PersonaApiConnectionPanel').then((module) => ({ default: module.PersonaApiConnectionPanel })));
const PersonaMcpSettingsPage = lazy(() => import('../shell/persona/settings/PersonaMcpSettingsPage').then((module) => ({ default: module.PersonaMcpSettingsPage })));
const EngineSettingsTab = lazy(() => import('../shell/persona/settings/EngineSettingsTab').then((module) => ({ default: module.EngineSettingsTab })));
const RoomAutomationSettings = lazy(() => import('./RoomAutomationSettings').then((module) => ({ default: module.RoomAutomationSettings })));
const RoomRequestDetails = lazy(() => import('./RoomRequestDetails').then((module) => ({ default: module.RoomRequestDetails })));
const CustomRequestSettingsTab = lazy(() => import('../shell/persona/settings/CustomRequestSettingsTab').then((module) => ({ default: module.CustomRequestSettingsTab })));

const EmbeddedMenu = lazy(() => import('../shell/MenuSheet').then((module) => ({ default: module.MenuSheet })));
const EmbeddedProviders = lazy(() => import('../shell/ApiProviderSheet').then((module) => ({ default: module.ApiProviderSheet })));

const ROOM_PAGES: Array<{ id: RoomPage; label: string; description: string; icon: IconName }> = [
  { id: 'identity', label: '角色资料', description: '名称、头像与基本信息', icon: 'persona' },
  { id: 'prompt', label: '提示词', description: '人设、消息模板与世界书', icon: 'promptScript' },
  { id: 'route', label: 'API 与模型', description: '模型、参数及自定义请求', icon: 'providerRoute' },
  { id: 'memory', label: '记忆', description: '记忆条目、摘要与资料', icon: 'memoryShelf' },
  { id: 'mcp', label: 'MCP 工具', description: '当前角色使用的服务器', icon: 'mcpServer' },
  { id: 'appearance', label: '房间外观', description: '背景、贴纸与聊天主题', icon: 'brush' },
  { id: 'automation', label: '主动消息', description: '当前角色的发送规则', icon: 'voice' },
  { id: 'logs', label: '运行日志', description: '请求记录与应用错误', icon: 'layers' }
];
const API_PAGES: Array<{ id: 'route' | 'engine' | 'custom'; label: string }> = [
  { id: 'route', label: '模型' },
  { id: 'engine', label: '参数' },
  { id: 'custom', label: '自定义请求' }
];

type RoomSettingsProps = {
  open: boolean;
  onClose: () => void;
  provider: ApiOverlayProps;
  menu: MenuOverlayProps;
  onDeleteCollaborator: (id: string) => void;
  currentPersona: Persona | null;
};

export function ConfluxQuickSettingsDrawer({
  open, onClose, provider, menu, onDeleteCollaborator, currentPersona
}: RoomSettingsProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pageRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activePage, setActivePage] = useState<RoomPage | null>(null);
  const surface = resolveRoomSettingsSurface(activePage);
  const [providerParent, setProviderParent] = useState<'route' | 'app'>('route');
  const [menuReturnPage, setMenuReturnPage] = useState<MenuOverlayPage>('root');
  const mcpServers = useRuntimeStore((state) => state.mcpServers);
  const mcpToolTimeoutSeconds = useRuntimeStore((state) => state.mcpToolTimeoutSeconds);
  const createMcpServer = useRuntimeStore((state) => state.createMcpServer);
  const updateMcpServer = useRuntimeStore((state) => state.updateMcpServer);
  const updateProvider = useRuntimeStore((state) => state.updateProvider);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    return () => { if (dialog.open) dialog.close(); };
  }, [open, surface]);

  useEffect(() => {
    if (open && surface === 'page') pageRef.current?.focus({ preventScroll: true });
  }, [open, surface, activePage]);

  useEffect(() => { setActivePage(null); setMenuReturnPage('root'); }, [currentPersona?.id, open]);
  const navigate = (page: RoomPage | null) => {
    setActivePage(page);
    scrollRef.current?.scrollTo({ top: 0 });
  };

  const openProviders = (parent: 'route' | 'app', returnPage: MenuOverlayPage = 'root') => {
    setProviderParent(parent);
    setMenuReturnPage(returnPage);
    navigate('providers');
  };
  const parentPage = resolveRoomSettingsParent(activePage, providerParent);
  const back = () => navigate(parentPage);
  const pageBack = () => { if (parentPage) back(); else onClose(); };
  const updatePersona = (patch: PersonaUpdatePatch) => {
    if (!currentPersona) return;
    usePersonaStore.getState().updateCollaborator(currentPersona.id, patch);
  };
  const selectAvatar = async (role: 'assistant' | 'user', files: FileList | File[]) => {
    if (!currentPersona) return;
    const [file] = Array.from(files);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      window.alert('请选择图片文件。');
      return;
    }
    try {
      const attachment = await createStoredAttachment({
        kind: 'image', name: file.name, mimeType: file.type || 'image/*', blob: file
      });
      usePersonaStore.getState().updateCollaborator(currentPersona.id, role === 'assistant'
        ? { assistantAvatarAssetId: attachment.assetId, assistantAvatarIconId: null }
        : { userAvatarAssetId: attachment.assetId, userAvatarIconId: null });
    } catch (error) {
      window.alert(error instanceof Error ? error.message : '头像保存失败');
    }
  };
  const setAvatarIcon = (role: 'assistant' | 'user', iconId: AvatarIconId | null) =>
    updatePersona(role === 'assistant' ? { assistantAvatarIconId: iconId } : { userAvatarIconId: iconId });
  const setAvatarShape = (role: 'assistant' | 'user', shape: AvatarShape) =>
    updatePersona(role === 'assistant' ? { assistantAvatarShape: shape } : { userAvatarShape: shape });
  const setAvatarSize = (role: 'assistant' | 'user', size: AvatarDisplaySize) =>
    updatePersona(role === 'assistant' ? { assistantAvatarSize: size } : { userAvatarSize: size });
  const deletePersona = () => {
    if (!currentPersona) return;
    const id = currentPersona.id;
    onDeleteCollaborator(id);
    if (!usePersonaStore.getState().personas.some((item) => item.id === id)) onClose();
  };
  const personaProps = {
    activeCollaboratorId: currentPersona?.id ?? null,
    activePersona: currentPersona,
    providers: provider.providers,
    activeProviderId: provider.activeProviderId,
    onUpdatePersona: updatePersona,
    onSelectPersonaAvatar: selectAvatar,
    onSetPersonaAvatarIcon: setAvatarIcon,
    onSetPersonaAvatarShape: setAvatarShape,
    onSetPersonaAvatarSize: setAvatarSize
  };
  const isApiPage = activePage === 'route' || activePage === 'engine' || activePage === 'custom';
  const currentPageMeta = ROOM_PAGES.find((page) => page.id === (isApiPage ? 'route' : activePage));
  const title = activePage === 'app' ? '应用设置' : activePage === 'providers' ? 'API 管理'
    : activePage === 'preview' ? '请求预览' : activePage === 'custom' ? '自定义请求'
    : activePage === 'appearance-css' ? '自定义 CSS' : activePage === 'appearance-library' ? '主题库'
    : currentPageMeta?.label ?? `${currentPersona?.name.trim() || '当前 AI'} · 房间设置`;
  if (!open) return null;

  const content = (
      <div className="conflux-quick-settings-content">
        <header className="conflux-quick-settings-header">
          {activePage !== null && activePage !== 'app' && activePage !== 'providers' ? (
            <button type="button" className="conflux-room-settings-back" onClick={surface === 'page' ? pageBack : back}
              aria-label={surface === 'page' && !parentPage ? '返回聊天' : '返回上一级'}>
              <Icon name="chevron" size={20} />
            </button>
          ) : null}
          <div className="conflux-room-settings-heading">
            <h2>{title}</h2>
            <p>{activePage === 'app' || activePage === 'providers' ? '全局设置 · 自动保存' : '只修改当前角色 · 自动保存'}</p>
          </div>
          <button type="button" className="conflux-quick-settings-close" onClick={onClose} aria-label="关闭房间设置">
            <Icon name="x" size={20} />
          </button>
        </header>
        <div className="conflux-quick-settings-scroll conflux-room-settings-scroll" ref={scrollRef}>
          {!currentPersona ? (
            <p className="conflux-room-settings-note">请先选择一个 AI 房间。</p>
          ) : activePage === null ? (
            <>
              <nav className="conflux-room-settings-nav" aria-label="房间设置">
                {ROOM_PAGES.map((page) => (
                  <button key={page.id} type="button" onClick={() => navigate(page.id)}>
                    <span className="conflux-room-settings-entry-icon"><Icon name={page.icon} size={19} /></span>
                    <span className="conflux-room-settings-entry-copy"><strong>{page.label}</strong><small>{page.description}</small></span>
                    <Icon name="chevron" size={16} />
                  </button>
                ))}
              </nav>
              <button type="button" className="conflux-room-settings-app-link"
                onClick={() => { setMenuReturnPage('root'); navigate('app'); }}>
                <Icon name="settings" size={18} />
                <span>应用设置</span>
                <Icon name="chevron" size={16} />
              </button>
            </>
          ) : activePage === 'app' || activePage === 'providers' ? (
            <Suspense fallback={<p className="conflux-room-settings-note">正在加载设置…</p>}>
              {activePage === 'app' ? (
                <EmbeddedMenu embedded open initialPage={menuReturnPage} theme={menu.theme}
                  onClose={back} onOpenApi={(returnPage) => openProviders('app', returnPage)} />
              ) : (
                <EmbeddedProviders {...provider} embedded open onBackToMenu={back} onClose={back} />
              )}
            </Suspense>
          ) : (
            <>
              {isApiPage ? (
                <nav className="conflux-room-settings-api-tabs" aria-label="API 与模型设置">
                  {API_PAGES.map((page) => (
                    <button key={page.id} type="button" aria-current={activePage === page.id ? 'page' : undefined}
                      onClick={() => navigate(page.id)}>{page.label}</button>
                  ))}
                </nav>
              ) : null}
              <div className="conflux-room-settings-detail" key={currentPersona.id + ':' + activePage}>
                <Suspense fallback={<p className="conflux-room-settings-note">正在加载设置…</p>}>
                  {activePage === 'identity' ? (
                    <BasicSettingsTab
                      {...personaProps}
                      showPromptSettings={false}
                      onDeletePersona={deletePersona}
                    />
                  ) : null}
                  {activePage === 'prompt' ? (
                    <>
                      <PromptSettingsTab {...personaProps} expandedUsesPageScroll />
                      <button type="button" className="conflux-room-settings-preview-link" onClick={() => navigate('preview')}>
                        <Icon name="promptScript" size={17} />
                        <span>查看实际请求记录</span>
                        <Icon name="chevron" size={16} />
                      </button>
                    </>
                  ) : null}
                  {activePage === 'route' ? (
                    <PersonaApiConnectionPanel {...personaProps}
                      onOpenProviderSettings={() => openProviders('route')}
                      onUpdateProvider={updateProvider} />
                  ) : null}
                  {activePage === 'engine' ? <EngineSettingsTab {...personaProps} /> : null}
                  {activePage === 'custom' ? <CustomRequestSettingsTab {...personaProps} /> : null}
                  {activePage === 'mcp' ? (
                    <PersonaMcpSettingsPage
                      {...personaProps}
                      mcpServers={mcpServers}
                      mcpToolTimeoutSeconds={mcpToolTimeoutSeconds}
                      onCreateMcpServer={createMcpServer}
                      onUpdateMcpServer={updateMcpServer}
                    />
                  ) : null}
                  {activePage === 'memory' ? <MemorySettingsTab {...personaProps} /> : null}
                  {activePage === 'appearance' || activePage === 'appearance-css' || activePage === 'appearance-library' ? (
                    <RoomSettingsTab {...personaProps}
                      page={activePage === 'appearance-css' ? 'css' : activePage === 'appearance-library' ? 'library' : 'overview'}
                      onPageChange={(page) => navigate(page === 'css' ? 'appearance-css' : page === 'library' ? 'appearance-library' : 'appearance')} />
                  ) : null}
                  {activePage === 'automation' ? (
                    <RoomAutomationSettings collaboratorId={currentPersona.id} />
                  ) : null}
                  {activePage === 'preview' ? <RoomRequestDetails collaboratorId={currentPersona.id} mode="preview" /> : null}
                  {activePage === 'logs' ? <RoomRequestDetails collaboratorId={currentPersona.id} mode="logs" /> : null}
                </Suspense>
              </div>
            </>
          )}
        </div>
      </div>
  );

  if (surface === 'page') return (
    <section ref={pageRef} tabIndex={-1} className="conflux-room-settings-drawer conflux-room-settings-page" aria-label={title}>
      {content}
    </section>
  );

  return (
    <dialog ref={dialogRef}
      className={`conflux-quick-settings-drawer conflux-room-settings-drawer${surface === 'modal' ? ' conflux-room-settings-modal' : ''}`}
      aria-label={title}
      onCancel={(event) => { event.preventDefault(); if (activePage) back(); else onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) { if (activePage) back(); else onClose(); } }}>
      {content}
    </dialog>
  );
}
