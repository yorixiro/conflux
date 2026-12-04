import { readConversationMessages } from '../../stores/chatCurrentPersistence';
import {
  resolveSemanticRecallConfig,
  type AssistantSemanticRecallConfig
} from '../../engines/request/requestSemanticRecallPlan';
import type { ChatMessage, Conversation } from '../../types/domain';
import { memoryTopicScore, resolveAutomaticRecallQuery } from '../../engines/request/requestRecallRelevance';

const AUTOMATIC_RECALL_WINDOW_MS = 7 * 24 * 60 * 60 * 1_000;
const AUTOMATIC_RECALL_MAX_BODY_COUNT = 24;

function shouldPreferLiveConversation(params: {
  conversation: Conversation;
  activeConversationId: string;
}) {
  return params.conversation.id === params.activeConversationId || params.conversation.messages.length > 0;
}

function mergeRecallConversation(params: {
  persisted?: Conversation;
  live: Conversation;
  activeConversationId: string;
  activeMessages: ChatMessage[];
}): Conversation {
  const liveMessages = params.live.id === params.activeConversationId
    ? params.activeMessages
    : params.live.messages;
  const messages = shouldPreferLiveConversation({
    conversation: {
      ...params.live,
      messages: liveMessages
    },
    activeConversationId: params.activeConversationId
  })
    ? liveMessages
    : params.persisted?.messages ?? params.live.messages;

  return {
    ...(params.persisted ?? params.live),
    ...params.live,
    messages
  };
}

export function mergeRequestSemanticRecallConversations(params: {
  persistedConversations: Conversation[];
  liveConversations: Conversation[];
  activeConversationId: string;
  activeMessages: ChatMessage[];
}): Conversation[] {
  const liveById = new Map(params.liveConversations.map((conversation) => [conversation.id, conversation]));
  const merged: Conversation[] = params.persistedConversations.map((persisted) => {
    const live = liveById.get(persisted.id);
    if (!live) return persisted;
    liveById.delete(persisted.id);
    return mergeRecallConversation({
      persisted,
      live,
      activeConversationId: params.activeConversationId,
      activeMessages: params.activeMessages
    });
  });

  for (const live of liveById.values()) {
    merged.push(mergeRecallConversation({
      live,
      activeConversationId: params.activeConversationId,
      activeMessages: params.activeMessages
    }));
  }

  return merged;
}

function sameCollaboratorScope(params: {
  currentCollaboratorId?: string | null;
  conversationCollaboratorId: string | null;
}) {
  if (!params.currentCollaboratorId) return true;
  return params.conversationCollaboratorId === params.currentCollaboratorId;
}

export function selectRequestSemanticRecallConversationIds(params: {
  conversations: Conversation[];
  activeConversationId: string;
  currentCollaboratorId?: string | null;
  config?: Partial<AssistantSemanticRecallConfig>;
  now?: number;
  query?: string;
}): string[] {
  const config = resolveSemanticRecallConfig(params.config);
  const count = Math.max(config.recentTailConversationCount, config.voiceAnchorCount);
  const candidates = params.conversations
    .filter((conversation) => conversation.id !== params.activeConversationId)
    .filter((conversation) => sameCollaboratorScope({
      currentCollaboratorId: params.currentCollaboratorId,
      conversationCollaboratorId: conversation.collaboratorId
    }))
    .sort((left, right) => right.updatedAt - left.updatedAt);
  const cutoff = (params.now ?? Date.now()) - AUTOMATIC_RECALL_WINDOW_MS;
  const titleHits = params.query ? candidates.map(conversation => ({conversation, score:memoryTopicScore(params.query!, conversation.title)}))
    .filter(item => item.score > 0).sort((a,b) => b.score - a.score).slice(0, 8).map(item => item.conversation) : [];
  const selected = [
    ...titleHits,
    ...candidates.filter((conversation) => conversation.updatedAt >= cutoff),
    ...candidates.slice(0, count)
  ];
  return Array.from(new Set(selected.map((conversation) => conversation.id)))
    .slice(0, AUTOMATIC_RECALL_MAX_BODY_COUNT);
}

function withMessages(conversation: Conversation, messages: ChatMessage[]): Conversation {
  return {
    ...conversation,
    messages
  };
}

export async function readRequestSemanticRecallConversationBodies(params: {
  conversationIds: string[];
  catalogConversations: Conversation[];
  activeConversationId: string;
  activeMessages: ChatMessage[];
}): Promise<Conversation[]> {
  const catalogById = new Map(params.catalogConversations.map((conversation) => [conversation.id, conversation]));
  const uniqueIds = Array.from(new Set(params.conversationIds.filter((conversationId) => conversationId.trim())));
  const loaded = await Promise.all(uniqueIds.map(async (conversationId) => {
    const catalog = catalogById.get(conversationId);
    if (!catalog) return null;
    if (conversationId === params.activeConversationId) {
      return withMessages(catalog, params.activeMessages);
    }
    try {
      return withMessages(catalog, await readConversationMessages(conversationId));
    } catch (error) {
      console.warn('[request] Semantic recall conversation body skipped.', error);
      return null;
    }
  }));

  return loaded.filter((conversation): conversation is Conversation => Boolean(conversation));
}

export async function readRequestSemanticRecallConversations(params: {
  liveConversations: Conversation[];
  activeConversationId: string;
  activeMessages: ChatMessage[];
  currentCollaboratorId?: string | null;
  config?: Partial<AssistantSemanticRecallConfig>;
}): Promise<Conversation[]> {
  const catalogConversations = mergeRequestSemanticRecallConversations({
    persistedConversations: [],
    liveConversations: params.liveConversations,
    activeConversationId: params.activeConversationId,
    activeMessages: params.activeMessages
  });
  const selectedConversationIds = selectRequestSemanticRecallConversationIds({
    conversations: catalogConversations,
    activeConversationId: params.activeConversationId,
    currentCollaboratorId: params.currentCollaboratorId,
    config: params.config,
    query: resolveAutomaticRecallQuery(params.activeMessages)
  });
  const loadedConversations = await readRequestSemanticRecallConversationBodies({
    conversationIds: selectedConversationIds,
    catalogConversations,
    activeConversationId: params.activeConversationId,
    activeMessages: params.activeMessages
  });

  return mergeRequestSemanticRecallConversations({
    persistedConversations: loadedConversations,
    liveConversations: catalogConversations,
    activeConversationId: params.activeConversationId,
    activeMessages: params.activeMessages
  });
}
