import { describe, expect, it, vi, afterEach } from 'vitest';
import { createPersonaTemplate } from '../../config/persona/personaBuilder';
import type { Conversation } from '../../types/domain';
import { useAppShellCollaboratorActions } from './useAppShellCollaboratorActions';

function conversation(id: string, collaboratorId: string | null): Conversation {
  return {
    id,
    title: id,
    collaboratorId,
    activeProjectId: null,
    messages: [{
      id: `${id}-message`,
      role: 'user',
      content: id,
      timestamp: 1
    }],
    toolLedger: [],
    workspaceLedger: [],
    task: null,
    draft: '',
    pinnedAt: null,
    updatedAt: 1
  };
}

describe('useAppShellCollaboratorActions', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalWindow === undefined) {
      // @ts-expect-error test cleanup for node environment
      delete globalThis.window;
      return;
    }
    globalThis.window = originalWindow;
  });

  it('moves the editing collaborator fallback in the action layer when deleting the current collaborator', () => {
    globalThis.window = {
      confirm: vi.fn(() => true)
    } as unknown as Window & typeof globalThis;

    const setEditingCollaboratorId = vi.fn();
    const setFrontstageCollaboratorId = vi.fn();
    const deleteCollaborator = vi.fn(() => true);

    const actions = useAppShellCollaboratorActions({
      personas: [
        createPersonaTemplate({
          id: 'pharos',
          name: 'Pharos',
          description: '灯塔'
        }),
        createPersonaTemplate({
          id: 'persona-2',
          name: 'Nova',
          description: '第二人格'
        })
      ],
      conversations: [],
      companionConnections: [],
      editingCollaboratorId: 'persona-2',
      frontstageCollaboratorId: null,
      activeCollaboratorId: 'pharos',
      activeWorld: 'collection',
      collectionShelf: 'info',
      activeConversationId: null,
      activeConversationCollaboratorId: null,
      createConversation: vi.fn(() => 'conversation-1'),
      createPersona: vi.fn(() => 'persona-new'),
      deleteCollaborator,
      orphanConversation: vi.fn(),
      setActiveCollaborator: vi.fn(),
      setEditingCollaboratorId,
      setActiveConversation: vi.fn(),
      deleteCollaboratorThemeSession: vi.fn(),
      setWorld: vi.fn(),
      setCollectionShelf: vi.fn(),
      setFrontstageCollaboratorId,
      clearPendingAttachments: vi.fn(),
      clearPendingCardReference: vi.fn(),
      rollbackPreviewForConversationDeletion: vi.fn(() => false),
      closeMenu: vi.fn()
    });

    actions.deleteCollaboratorFromPanel('persona-2');

    expect(deleteCollaborator).toHaveBeenCalledWith('persona-2');
    expect(setEditingCollaboratorId).toHaveBeenCalledWith('pharos');
    expect(setFrontstageCollaboratorId).not.toHaveBeenCalled();
  });

  it('opens existing and newly created collaborator settings from retired group world state', () => {
    const setActiveCollaborator = vi.fn();
    const setEditingCollaboratorId = vi.fn();
    const setFrontstageCollaboratorId = vi.fn();
    const setCollectionShelf = vi.fn();
    const setWorld = vi.fn();

    const actions = useAppShellCollaboratorActions({
      personas: [
        createPersonaTemplate({
          id: 'pharos',
          name: 'Pharos',
          description: '灯塔'
        })
      ],
      conversations: [],
      companionConnections: [],
      editingCollaboratorId: null,
      frontstageCollaboratorId: null,
      activeCollaboratorId: null,
      activeWorld: 'group',
      collectionShelf: 'info',
      activeConversationId: null,
      activeConversationCollaboratorId: null,
      createConversation: vi.fn(() => 'conversation-1'),
      createPersona: vi.fn(() => 'persona-new'),
      deleteCollaborator: vi.fn(() => true),
      orphanConversation: vi.fn(),
      setActiveCollaborator,
      setEditingCollaboratorId,
      setActiveConversation: vi.fn(),
      deleteCollaboratorThemeSession: vi.fn(),
      setWorld,
      setCollectionShelf,
      setFrontstageCollaboratorId,
      clearPendingAttachments: vi.fn(),
      clearPendingCardReference: vi.fn(),
      rollbackPreviewForConversationDeletion: vi.fn(() => false),
      closeMenu: vi.fn()
    });

    actions.openCollaboratorInfo('pharos');

    expect(setActiveCollaborator).toHaveBeenCalledWith('pharos');
    expect(setEditingCollaboratorId).toHaveBeenCalledWith('pharos');
    expect(setFrontstageCollaboratorId).toHaveBeenCalledWith('pharos');
    expect(setCollectionShelf).toHaveBeenCalledWith('info');
    expect(setWorld).toHaveBeenCalledWith('collection');

    actions.createCustomCollaborator();

    expect(setActiveCollaborator).toHaveBeenLastCalledWith('persona-new');
    expect(setEditingCollaboratorId).toHaveBeenLastCalledWith('persona-new');
    expect(setFrontstageCollaboratorId).toHaveBeenLastCalledWith('persona-new');
    expect(setCollectionShelf).toHaveBeenLastCalledWith('info');
    expect(setWorld).toHaveBeenLastCalledWith('collection');
  });

  it('ignores a missing conversation owner instead of creating a collaborator for deletion', () => {
    globalThis.window = {
      confirm: vi.fn(() => true)
    } as unknown as Window & typeof globalThis;

    const deleteCollaborator = vi.fn(() => true);
    const orphanConversation = vi.fn();

    const actions = useAppShellCollaboratorActions({
      personas: [
        createPersonaTemplate({
          id: 'pharos',
          name: 'Pharos',
          description: '灯塔'
        })
      ],
      conversations: [
        conversation('conversation-zombie', 'persona-missing'),
        conversation('conversation-known', 'pharos')
      ],
      companionConnections: [],
      editingCollaboratorId: 'persona-missing',
      frontstageCollaboratorId: 'persona-missing',
      activeCollaboratorId: 'pharos',
      activeWorld: 'collection',
      collectionShelf: 'info',
      activeConversationId: 'conversation-zombie',
      activeConversationCollaboratorId: 'persona-missing',
      createConversation: vi.fn(() => 'conversation-next'),
      createPersona: vi.fn(() => 'persona-new'),
      deleteCollaborator,
      orphanConversation,
      setActiveCollaborator: vi.fn(),
      setEditingCollaboratorId: vi.fn(),
      setActiveConversation: vi.fn(),
      deleteCollaboratorThemeSession: vi.fn(),
      setWorld: vi.fn(),
      setCollectionShelf: vi.fn(),
      setFrontstageCollaboratorId: vi.fn(),
      clearPendingAttachments: vi.fn(),
      clearPendingCardReference: vi.fn(),
      rollbackPreviewForConversationDeletion: vi.fn(() => false),
      closeMenu: vi.fn()
    });

    actions.deleteCollaboratorFromPanel('persona-missing');

    expect(window.confirm).not.toHaveBeenCalled();
    expect(deleteCollaborator).not.toHaveBeenCalled();
    expect(orphanConversation).not.toHaveBeenCalled();
  });
});
