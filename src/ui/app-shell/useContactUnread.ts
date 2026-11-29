import { useEffect, useRef, useState } from 'react';
import type { Conversation } from '../../types/domain';
import type { AppReplyNotification } from '../../stores/spaceStoreTypes';

export function useContactUnread(
  conversations: Conversation[] | undefined,
  loadedIds: string[] | undefined,
  notifications: AppReplyNotification[],
  visibleConversationId: string | null
) {
  const latestSeen = useRef(new Map<string, { id: string; at: number }>());
  const seenNotifications = useRef(new Set<string>());
  const [unreadIds, setUnreadIds] = useState<string[]>([]);

  useEffect(() => {
    const loaded = new Set(loadedIds ?? []);
    const changed = new Set<string>();
    const liveIds = new Set(conversations?.map(conversation => conversation.id) ?? []);
    for (const conversation of conversations ?? []) {
      if (!loaded.has(conversation.id)) continue;
      const latest = [...conversation.messages].reverse().find(message =>
        message.role === 'assistant' && !message.toolInvocation && message.origin !== 'tool-runtime'
        && (message.content.trim() || message.attachments?.length));
      const previous = latestSeen.current.get(conversation.id);
      const next = { id: latest?.id ?? '', at: latest?.timestamp ?? 0 };
      if (previous && previous.id !== next.id && next.id && next.at >= previous.at &&
        conversation.id !== visibleConversationId) {
        changed.add(conversation.id);
      }
      latestSeen.current.set(conversation.id, next);
    }
    for (const notification of notifications) {
      if (seenNotifications.current.has(notification.id)) continue;
      seenNotifications.current.add(notification.id);
      if (notification.conversationId !== visibleConversationId) changed.add(notification.conversationId);
    }
    setUnreadIds(previous => {
      const next = [...new Set([...previous, ...changed])].filter(id =>
        id !== visibleConversationId && (!conversations || liveIds.has(id)));
      return next.length === previous.length && next.every((id, index) => id === previous[index]) ? previous : next;
    });
  }, [conversations, loadedIds, notifications, visibleConversationId]);

  return unreadIds;
}
