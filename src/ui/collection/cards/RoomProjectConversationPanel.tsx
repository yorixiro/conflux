import { resolveConversationCollaboratorName } from '../../../engines/conversationOwnership';
import { displayConversationTitle } from '../../../stores/chatStoreTitles';
import { useI18n } from '../../../i18n';
import { Icon } from '../../Icon';
import { runImpactAction } from '../../haptics';
import { useSwipeDelete } from '../grid/useSwipeDelete';
import { conversationUpdatedLabel, recentConversationCopy } from '../collectionUtils';
import type { Conversation, Persona } from '../../../types/domain';

function RoomProjectConversationRow({
  conversation,
  personas,
  active,
  onOpen,
  onDelete
}: {
  conversation: Conversation;
  personas: Persona[];
  active: boolean;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const { t, language } = useI18n();
  const collaboratorName = resolveConversationCollaboratorName(conversation, personas);
  const excerpt = recentConversationCopy(conversation, language);
  const title = displayConversationTitle(conversation);
  const swipeDelete = useSwipeDelete();

  return (
    <div
      className={`room-project-conversation-row-shell ${active ? 'active' : ''} ${swipeDelete.open ? 'swipe-open' : ''} ${swipeDelete.dragging ? 'swiping' : ''}`}
      style={swipeDelete.style}
      {...swipeDelete.swipeProps}
    >
      <button
        type="button"
        className="room-project-conversation-row-delete"
        data-swipe-delete-action="true"
        onClick={(event) => {
          runImpactAction(() => {
            swipeDelete.close();
            onDelete();
          }, { element: event.currentTarget });
        }}
        aria-label={t('collection.workspace.deleteConversationAria', { title })}
      >
        {t('collection.workspace.delete')}
      </button>
      <button
        type="button"
        className={`room-project-conversation-row ${active ? 'active' : ''}`}
        onClick={(event) => {
          if (swipeDelete.open) {
            swipeDelete.close();
            return;
          }
          swipeDelete.close();
          runImpactAction(onOpen, { element: event.currentTarget });
        }}
      >
        <span className="room-project-conversation-row-copy">
          <strong>{title}</strong>
          <small>{collaboratorName} · {conversationUpdatedLabel(conversation, language)}</small>
          {excerpt ? <span>{excerpt}</span> : null}
        </span>
        {active ? <span className="room-project-conversation-row-state">{t('collection.workspace.current')}</span> : null}
      </button>
    </div>
  );
}

type RoomProjectConversationPanelProps = {
  conversations: Conversation[];
  personas: Persona[];
  activeConversationId: string | null;
  onCreateProjectChat: () => void;
  onOpenProjectChat: (conversationId: string) => void;
  onDeleteProjectChat: (conversationId: string, title: string) => void;
};

export function RoomProjectConversationPanel({
  conversations, personas, activeConversationId,
  onCreateProjectChat, onOpenProjectChat, onDeleteProjectChat
}: RoomProjectConversationPanelProps) {
  const { t } = useI18n();
  return (
    <section className="room-project-fullscreen-section room-project-fullscreen-section--conversations">
      <div className="room-project-fullscreen-section-head">
        <span className="room-project-fullscreen-section-label">
          <Icon name="send" size={13} />
          <strong>{t('collection.workspace.conversationsSection')}</strong>
        </span>
        <span className="room-project-fullscreen-section-tools">
          <small className="room-project-section-count">{t('collection.workspace.conversationCount', { count: conversations.length })}</small>
          <button
            type="button"
            className="room-project-section-action"
            aria-label={t('collection.workspace.newConversationAria')}
            onClick={(event) => {
              runImpactAction(onCreateProjectChat, { element: event.currentTarget });
            }}
          >
            <Icon name="plus" size={11} />
            <span>{t('collection.workspace.newConversation')}</span>
          </button>
        </span>
      </div>
      {conversations.length > 0 ? (
        <div className="room-project-conversation-list">
          {conversations.map((conversation) => (
            <RoomProjectConversationRow
              key={conversation.id}
              conversation={conversation}
              personas={personas}
              active={conversation.id === activeConversationId}
              onOpen={() => onOpenProjectChat(conversation.id)}
              onDelete={() => onDeleteProjectChat(conversation.id, displayConversationTitle(conversation))}
            />
          ))}
        </div>
      ) : (
        <div className="room-project-fullscreen-empty room-project-fullscreen-empty--compact">
          <span className="room-project-fullscreen-empty-icon" aria-hidden="true">
            <Icon name="send" size={14} />
          </span>
          <span className="room-project-fullscreen-empty-copy">
            <strong>{t('collection.workspace.emptyConversationsTitle')}</strong>
            <p>{t('collection.workspace.emptyConversationsDetail')}</p>
          </span>
        </div>
      )}
    </section>
  );
}
