import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import stickerAdapterCss from '../keke-original/adapter.css?raw';
import { createPersonaTemplate } from '../../config/persona/personaBuilder';
import { DesktopAppSidebar, type DesktopAppSidebarProps } from './DesktopAppSidebar';

const theme = vi.hoisted(() => ({ activePresetId: 'keke-doodle' }));
vi.mock('../../stores/spaceStore', () => ({
  useSpaceStore: (selector: (state: unknown) => unknown) => selector({ theme, appLanguage: 'zh-CN', applyThemePreset: vi.fn() })
}));
vi.mock('../collaborator/PersonaAvatar', () => ({ PersonaAvatar: () => null }));
vi.mock('./useConversationLibrarySearch', () => ({
  useConversationLibrarySearch: () => ({ results: [], status: 'idle' })
}));


function props(): DesktopAppSidebarProps {
  const chatPersona = createPersonaTemplate({ id: 'chat-ai', name: 'Chat AI', description: '角色简介不应出现在消息列表' });
  const editingPersona = createPersonaTemplate({ id: 'editing-ai', name: 'Editing AI', description: '' });
  return {
    presentation: 'sidebar', initialTab: 'profile', activeWorld: 'chat',
    activeConversationId: null, collectionShelf: 'dialogue', collaboratorScopeId: editingPersona.id,
    currentCollaborator: editingPersona, chatCollaborator: chatPersona,
    collaborators: [chatPersona, editingPersona], conversations: [], shelfItems: [], collapsed: false,
    onToggleCollapsed: vi.fn(), onSelectCollaborator: vi.fn(), onCreateCustomCollaborator: vi.fn(),
    onCreateCollaboratorFromBuilder: vi.fn(), onEditCollaborator: vi.fn(), onSelectShelf: vi.fn(),
    onOpenConversation: vi.fn(), onRenameConversation: vi.fn(), onToggleConversationPinned: vi.fn(),
    onDeleteConversation: vi.fn(), onCreateConversation: vi.fn(), onOpenGroupWorld: vi.fn(),
    onOpenSettings: vi.fn(), onOpenApi: vi.fn()
  };
}

describe('chat list and profile separation', () => {
  it('places the AI directory on the conversation page, not inside the profile drawer', () => {
    const sidebar = props();
    const hubHtml = renderToStaticMarkup(<DesktopAppSidebar {...sidebar} presentation="hub" onBackToChat={vi.fn()} />);
    const profileHtml = renderToStaticMarkup(<DesktopAppSidebar {...sidebar} presentation="profile" />);
    expect(hubHtml).toContain('AI 通讯录');
    expect(hubHtml).toContain('新建角色');
    expect(hubHtml).toContain('aria-label="搜索对话"');
    expect(hubHtml).not.toContain('暂无角色简介');
    expect(hubHtml).not.toContain('角色简介不应出现在消息列表');
    expect(hubHtml).not.toContain('更多创建方式');
    expect(hubHtml).not.toContain('最近对话');
    expect(hubHtml).not.toContain('搜索聊天记录');
    expect(hubHtml).toContain('Chat AI');
    expect(profileHtml).not.toContain('AI 通讯录');
    expect(profileHtml).toContain('Chat AI');
  });
});

describe('message list previews', () => {
  it('shows a real latest message and an unread indicator rather than the persona description', () => {
    const sidebar = props();
    const html = renderToStaticMarkup(<DesktopAppSidebar {...sidebar} presentation="hub"
      contactUnreadIds={['thread-one']}
      contactSummaries={[{
        id: 'thread-one', title: '对话', displayTitle: '对话', collaboratorId: 'chat-ai',
        activeProjectId: null, activeProjectTitle: null, messageCount: 2,
        updatedAt: 1760000000000, pinnedAt: null, latestExcerpt: '今天聊得很开心', searchMatches: null
      }]} />);
    expect(html).toContain('今天聊得很开心');
    expect(html).toContain('chat-contact-unread');
    expect(html).not.toContain('角色简介不应出现在消息列表');
  });
});

describe('compact chat drawer', () => {
  it('does not let the sticker skin target application sidebar chrome', () => {
    expect(stickerAdapterCss).not.toMatch(/\.conflux-sidebar-dialog|\.conflux-sidebar-tabs|\.desktop-app-sidebar/);
  });
  it('has one close action and no repeated profile or navigation controls', () => {
    const sidebar = props();
    const html = renderToStaticMarkup(<DesktopAppSidebar {...sidebar} onCloseDrawer={vi.fn()} onOpenHome={vi.fn()} />);
    expect(html).toContain('关闭聊天侧栏');
    expect(html).toContain('资料日历');
    expect(html).toContain('<h2>Chat AI</h2>');
    expect(html.match(/>Chat AI</g)).toHaveLength(1);
    expect(html).not.toContain('desktop-app-sidebar-topline');
    expect(html).not.toContain('角色简介不应出现在消息列表');
    expect(html).not.toContain('角色设置');
    expect(html).not.toContain('desktop-sidebar-footer');
  });
  it('keeps one new conversation control beside the search field', () => {
    const html = renderToStaticMarkup(<DesktopAppSidebar {...props()} initialTab="library" onCloseDrawer={vi.fn()} />);
    expect(html).toContain('aria-label="搜索聊天记录"');
    expect(html.match(/aria-label="新建对话"/g)).toHaveLength(1);
    expect(html).not.toContain('conflux-library-role-select');
    expect(html).not.toContain('角色设置');
  });
});

describe('profile stays focused on the persona across themes', () => {
  it.each(['keke-doodle', 'keke-pois', 'polaris'])('keeps model configuration out of the %s profile', (preset) => {
    theme.activePresetId = preset;
    const html = renderToStaticMarkup(<DesktopAppSidebar {...props()} />);
    expect(html).toContain('Chat AI');
    expect(html).not.toContain('拉取模型列表');
    expect(html).not.toContain('conflux-profile-model');
  });
});
