import type { CollectionShelf, Conversation, Persona, PolarisCompanionConnection, World } from '../../types/domain';
import { disconnectCompanionConnection } from '../../app/companion/companionConnectionActions';
import {
  enterChatWorld,
  enterCollaboratorCollectionScope,
  revealCollaboratorInfo
} from '../../app/shell/frontstageNavigation';
import { isCompanionCollaboratorId } from '../../engines/companion';
import {
  orphanCollaboratorConversationSessions,
  openConversationForCollaborator
} from '../../app/chat/chatConversationSession';

type AppShellCollaboratorActionsArgs = {
  personas: Persona[];
  conversations: Conversation[];
  companionConnections: PolarisCompanionConnection[];
  editingCollaboratorId: string | null;
  frontstageCollaboratorId: string | null;
  activeCollaboratorId: string | null;
  activeWorld: World;
  collectionShelf: CollectionShelf;
  activeConversationId: string | null;
  activeConversationCollaboratorId: string | null;
  createConversation: (collaboratorId?: string | null) => string;
  createPersona: (options?: { activate?: boolean; template?: 'builder' | 'custom' }) => string;
  deleteCollaborator: (collaboratorId: string) => boolean;
  orphanConversation: (conversationId: string) => void;
  setActiveCollaborator: (collaboratorId: string) => void;
  setEditingCollaboratorId: (collaboratorId: string | null) => void;
  setActiveConversation: (conversationId: string) => void;
  deleteCollaboratorThemeSession: (collaboratorId: string) => void;
  setWorld: (world: World) => void;
  setCollectionShelf: (shelf: CollectionShelf) => void;
  setFrontstageCollaboratorId: (collaboratorId: string | null) => void;
  clearPendingAttachments: () => void;
  clearPendingCardReference: () => void;
  rollbackPreviewForConversationDeletion: (conversationId: string) => boolean;
  closeMenu: () => void;
};

export function useAppShellCollaboratorActions({
  personas,
  conversations,
  companionConnections,
  editingCollaboratorId,
  frontstageCollaboratorId,
  activeCollaboratorId,
  activeWorld,
  collectionShelf,
  activeConversationId,
  activeConversationCollaboratorId,
  createConversation,
  createPersona,
  deleteCollaborator,
  orphanConversation,
  setActiveCollaborator,
  setEditingCollaboratorId,
  setActiveConversation,
  deleteCollaboratorThemeSession,
  setWorld,
  setCollectionShelf,
  setFrontstageCollaboratorId,
  clearPendingAttachments,
  clearPendingCardReference,
  rollbackPreviewForConversationDeletion,
  closeMenu
}: AppShellCollaboratorActionsArgs) {
  const findPersistedCollaborator = (collaboratorId: string) =>
    personas.find((persona) => persona.id === collaboratorId) ?? null;
  const findCollaborator = (collaboratorId: string) =>
    findPersistedCollaborator(collaboratorId) ?? null;

  const openCollaboratorInfo = (collaboratorId?: string | null) => {
    const targetCollaboratorId = collaboratorId !== undefined
      ? collaboratorId
      : editingCollaboratorId ?? frontstageCollaboratorId ?? activeCollaboratorId;

    if (targetCollaboratorId) {
      if (!isCompanionCollaboratorId(targetCollaboratorId)) {
        if (!findPersistedCollaborator(targetCollaboratorId)) {
          enterCollaboratorCollectionScope({
            activeWorld,
            setFrontstageCollaboratorId,
            setCollectionShelf,
            setWorld
          }, null);
          closeMenu();
          revealCollaboratorInfo({ setWorld, setCollectionShelf });
          return;
        }
        setActiveCollaborator(targetCollaboratorId);
        setEditingCollaboratorId(targetCollaboratorId);
      }
      enterCollaboratorCollectionScope({
        activeWorld,
        setFrontstageCollaboratorId,
        setCollectionShelf,
        setWorld
      }, targetCollaboratorId);
    } else if (collaboratorId === null) {
      enterCollaboratorCollectionScope({
        activeWorld,
        setFrontstageCollaboratorId,
        setCollectionShelf,
        setWorld
      }, null);
    }
    closeMenu();
    revealCollaboratorInfo({ setWorld, setCollectionShelf });
  };

  const createCustomCollaborator = () => {
    closeMenu();
    const nextId = createPersona({ activate: false, template: 'custom' });
    // The current render's personas list does not include the new role yet.
    setActiveCollaborator(nextId);
    setEditingCollaboratorId(nextId);
    setFrontstageCollaboratorId(nextId);
    revealCollaboratorInfo({ setWorld, setCollectionShelf });
    return nextId;
  };

  const talkToCollaborator = (collaboratorId: string) => {
    if (isCompanionCollaboratorId(collaboratorId)) {
      const connection = companionConnections.find((entry) => entry.collaboratorId === collaboratorId) ?? null;
      if (!connection) return;
      if (activeWorld === 'group') {
        setCollectionShelf('dialogue');
      }
      setFrontstageCollaboratorId(collaboratorId);
      if (activeConversationId !== connection.conversationId) {
        clearPendingAttachments();
        clearPendingCardReference();
      }
      setActiveConversation(connection.conversationId);
      enterChatWorld({ setWorld });
      return;
    }
    if (activeWorld === 'group') {
      setCollectionShelf('dialogue');
    }
    if (!findPersistedCollaborator(collaboratorId)) return;
    setFrontstageCollaboratorId(collaboratorId);
    setActiveCollaborator(collaboratorId);
    setEditingCollaboratorId(collaboratorId);
    openConversationForCollaborator({
      conversations,
      personas,
      activeCollaboratorId
    }, {
      createConversation,
      setActiveConversation,
      clearPendingAttachments,
      clearPendingCardReference
    }, collaboratorId);
    enterChatWorld({ setWorld });
  };

  const deleteCollaboratorFromPanel = (collaboratorId: string) => {
    if (isCompanionCollaboratorId(collaboratorId)) {
      const connection = companionConnections.find((entry) => entry.collaboratorId === collaboratorId) ?? null;
      if (!connection || !window.confirm(`确认断开 ${connection.label}？这不会删掉电脑端，只会把手机这边的 companion 入口收掉。`)) return;
      void disconnectCompanionConnection(connection.id);
      if (activeConversationId === connection.conversationId) {
        orphanConversation(connection.conversationId);
      }
      if (frontstageCollaboratorId === collaboratorId) {
        setFrontstageCollaboratorId(activeCollaboratorId);
      }
      deleteCollaboratorThemeSession(collaboratorId);
      return;
    }
    const persona = findCollaborator(collaboratorId);
    if (!persona || !window.confirm(`确认删除 ${persona.name}？TA 的历史对话会保留在“全部”里，但不再归属于任何协作者。`)) return;

    const nextPersonas = personas.filter((candidate) => candidate.id !== collaboratorId);
    const fallbackCollaboratorId = nextPersonas[0]?.id ?? null;

    const wasCurrentCollaborator = frontstageCollaboratorId === collaboratorId;
    const wasEditingCollaborator = editingCollaboratorId === collaboratorId;
    const cleanup = orphanCollaboratorConversationSessions({
      collaboratorId,
      conversations,
      personas: nextPersonas,
      activeCollaboratorId,
      activeConversationId
    }, {
      createConversation,
      setActiveConversation,
      clearPendingAttachments,
      clearPendingCardReference,
      orphanConversation,
      rollbackPreviewForConversationDeletion
    });
    const didDelete = deleteCollaborator(collaboratorId);
    if (!didDelete) return;

    if (wasCurrentCollaborator || cleanup.nextConversationId || activeConversationCollaboratorId === collaboratorId) {
      setFrontstageCollaboratorId(cleanup.nextCollaboratorId ?? fallbackCollaboratorId);
    }
    if (wasEditingCollaborator) {
      setEditingCollaboratorId(cleanup.nextCollaboratorId ?? fallbackCollaboratorId);
    }
    deleteCollaboratorThemeSession(collaboratorId);
  };

  return {
    openCollaboratorInfo,
    createCustomCollaborator,
    createCustomPersona: createCustomCollaborator,
    talkToCollaborator,
    deleteCollaboratorFromPanel
  };
}
