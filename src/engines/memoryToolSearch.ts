import type { ChatMessage, Conversation, PersonaConversationSummary } from '../types/domain';
import {
  buildConversationSemanticChunks,
  searchMemoryRetrievalChunks,
  normalizeMemoryRetrievalText,
  tokenizeMemoryRetrievalQuery,
  type MemoryRetrievalSearchResult
} from './memoryRetrievalIndex';
import {
  isMemoryTimeInRange,
  resolveMemorySearchQuery,
  type MemorySearchTimeRange
} from './memorySearchTime';

export type MemorySearchMode = 'auto' | 'summary' | 'source';

export type MemorySummarySearchResult = {
  kind: 'summary';
  id: string;
  title: string;
  content: string;
  updatedAt: number;
  sourceConversationIds: string[];
  sourceMessageIds: string[];
  score: number;
  matchedKeywords: string[];
};

export type MemorySourceSearchResult = {
  kind: 'source';
  conversationId: string;
  conversationTitle: string;
  sourceMessageIds: string[];
  title: string;
  text: string;
  updatedAt: number;
  score: number;
  matchedKeywords: string[];
};

export type MemorySearchResult = {
  summaries: MemorySummarySearchResult[];
  sources: MemorySourceSearchResult[];
  timeRange?: MemorySearchTimeRange;
};

export type MemorySourceOpenResult = {
  conversationId: string;
  conversationTitle: string;
  updatedAt: number;
  messages: Array<Pick<ChatMessage, 'id' | 'role' | 'content' | 'timestamp'>>;
  truncated: boolean;
};

const DEFAULT_MEMORY_SEARCH_MAX_RESULTS = 3;
const DEFAULT_MEMORY_SOURCE_OPEN_MAX_CHARS = 8_000;
const MEMORY_SEARCH_LOAD_BATCH_SIZE = 8;

type MemorySearchConversation = Pick<
  Conversation,
  'id' | 'title' | 'collaboratorId' | 'updatedAt' | 'messages'
>;

function resolvePositiveLimit(value: number | undefined, fallback: number) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 1) return fallback;
  return Math.floor(value);
}

function sameCollaboratorScope(args: {
  currentCollaboratorId?: string | null;
  conversationCollaboratorId: string | null;
}) {
  if (!args.currentCollaboratorId) return true;
  return args.conversationCollaboratorId === args.currentCollaboratorId;
}

function scoreSummary(query: string, summary: PersonaConversationSummary): MemorySummarySearchResult | null {
  const queryText = normalizeMemoryRetrievalText(query);
  const queryTerms = tokenizeMemoryRetrievalQuery(query);
  const title = summary.title.trim() || '未命名摘要';
  const content = summary.content.trim();
  const searchable = normalizeMemoryRetrievalText([
    title,
    content,
    summary.subjectCollaboratorName,
    summary.userLabel
  ].filter(Boolean).join('\n'));
  const exactPhraseMatch = queryText.length > 0 && searchable.includes(queryText);
  const matchedKeywords = queryTerms.filter((term) => searchable.includes(term));
  if (queryText && !exactPhraseMatch && !matchedKeywords.length) return null;

  const overlapScore = queryTerms.length
    ? matchedKeywords.length / Math.sqrt(queryTerms.length * Math.max(tokenizeMemoryRetrievalQuery(searchable).length, 1))
    : 0;
  const recencyScore = summary.updatedAt > 0 ? Math.log10(summary.updatedAt + 1) / 100 : 0;

  return {
    kind: 'summary',
    id: summary.id,
    title,
    content,
    updatedAt: summary.updatedAt,
    sourceConversationIds: summary.sourceConversationIds,
    sourceMessageIds: summary.sourceMessageIds,
    score: (exactPhraseMatch ? 2 : 0) + overlapScore + recencyScore,
    matchedKeywords: Array.from(new Set(matchedKeywords))
  };
}

function mapSourceResult(result: MemoryRetrievalSearchResult): MemorySourceSearchResult {
  const { chunk } = result;
  return {
    kind: 'source',
    conversationId: chunk.conversationId,
    conversationTitle: chunk.conversationTitle,
    sourceMessageIds: chunk.sourceMessageIds,
    title: chunk.title,
    text: chunk.exactText,
    updatedAt: chunk.updatedAt,
    score: result.score,
    matchedKeywords: result.matchedKeywords
  };
}

function mapRecentSourceChunk(
  chunk: ReturnType<typeof buildConversationSemanticChunks>[number]
): MemorySourceSearchResult {
  return {
    kind: 'source',
    conversationId: chunk.conversationId,
    conversationTitle: chunk.conversationTitle,
    sourceMessageIds: chunk.sourceMessageIds,
    title: chunk.title,
    text: chunk.exactText,
    updatedAt: chunk.updatedAt,
    score: 0,
    matchedKeywords: []
  };
}

function dedupeSources(results: MemorySourceSearchResult[]) {
  const seen = new Set<string>();
  return results.filter((result) => {
    const key = `${result.conversationId}:${result.sourceMessageIds.join('|')}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function sortSources(results: MemorySourceSearchResult[]) {
  return [...results].sort((left, right) => {
    const scoreDelta = right.score - left.score;
    if (scoreDelta !== 0) return scoreDelta;
    return right.updatedAt - left.updatedAt;
  });
}

export function searchCollaboratorMemorySources(args: {
  query: string;
  mode?: MemorySearchMode;
  maxResults?: number;
  summaries?: PersonaConversationSummary[];
  conversations: MemorySearchConversation[];
  activeConversationId?: string | null;
  currentCollaboratorId?: string | null;
  now?: number;
}): MemorySearchResult {
  const mode = args.mode ?? 'auto';
  const maxResults = resolvePositiveLimit(args.maxResults, DEFAULT_MEMORY_SEARCH_MAX_RESULTS);
  const resolvedQuery = resolveMemorySearchQuery(args.query, args.now);
  const summaries = mode === 'source'
    ? []
    : (args.summaries ?? [])
        .filter((summary) => isMemoryTimeInRange(summary.updatedAt, summary.updatedAt, resolvedQuery.timeRange))
        .flatMap((summary) => scoreSummary(resolvedQuery.text, summary) ?? [])
        .sort((left, right) => {
          const scoreDelta = right.score - left.score;
          if (scoreDelta !== 0) return scoreDelta;
          return right.updatedAt - left.updatedAt;
        })
        .slice(0, maxResults);

  const chunks = mode === 'summary'
    ? []
    : buildConversationSemanticChunks({
        conversations: args.conversations,
        activeConversationId: args.activeConversationId,
        currentCollaboratorId: args.currentCollaboratorId
      }).filter((chunk) => isMemoryTimeInRange(chunk.createdAt, chunk.updatedAt, resolvedQuery.timeRange));
  const sourceResults = mode === 'summary'
    ? []
    : resolvedQuery.text
      ? dedupeSources(searchMemoryRetrievalChunks({
          query: resolvedQuery.text,
          chunks
        }).map(mapSourceResult)).slice(0, maxResults)
      : chunks.map(mapRecentSourceChunk).slice(0, maxResults);

  return {
    summaries,
    sources: sourceResults,
    ...(resolvedQuery.timeRange ? { timeRange: resolvedQuery.timeRange } : {})
  };
}

export async function searchCollaboratorMemoryCatalog(args: {
  query: string;
  mode?: MemorySearchMode;
  maxResults?: number;
  summaries?: PersonaConversationSummary[];
  conversations: MemorySearchConversation[];
  activeConversationId?: string | null;
  currentCollaboratorId?: string | null;
  loadConversationMessages: (conversationId: string) => Promise<ChatMessage[]>;
  now?: number;
}): Promise<MemorySearchResult> {
  const maxResults = resolvePositiveLimit(args.maxResults, DEFAULT_MEMORY_SEARCH_MAX_RESULTS);
  const summaryResult = searchCollaboratorMemorySources({
    ...args,
    conversations: [],
    mode: args.mode === 'source' ? 'source' : 'summary',
    maxResults
  });
  if (args.mode === 'summary') return summaryResult;

  const candidates = args.conversations
    .filter((conversation) => conversation.id !== args.activeConversationId)
    .filter((conversation) => sameCollaboratorScope({
      currentCollaboratorId: args.currentCollaboratorId,
      conversationCollaboratorId: conversation.collaboratorId
    }))
    .filter((conversation) => !summaryResult.timeRange || conversation.updatedAt >= summaryResult.timeRange.from)
    .sort((left, right) => right.updatedAt - left.updatedAt);
  let sources: MemorySourceSearchResult[] = [];

  for (let index = 0; index < candidates.length; index += MEMORY_SEARCH_LOAD_BATCH_SIZE) {
    const batch = candidates.slice(index, index + MEMORY_SEARCH_LOAD_BATCH_SIZE);
    const loaded = (await Promise.all(batch.map(async (conversation) => {
      if (conversation.messages.length) return conversation;
      try {
        return {
          ...conversation,
          messages: await args.loadConversationMessages(conversation.id)
        };
      } catch {
        return null;
      }
    }))).filter((conversation): conversation is MemorySearchConversation => Boolean(conversation));
    const batchResult = searchCollaboratorMemorySources({
      ...args,
      summaries: [],
      conversations: loaded,
      mode: 'source',
      maxResults
    });
    sources = dedupeSources(sortSources([...sources, ...batchResult.sources])).slice(0, maxResults);
  }

  return {
    summaries: summaryResult.summaries,
    sources,
    ...(summaryResult.timeRange ? { timeRange: summaryResult.timeRange } : {})
  };
}

export function openConversationMemorySource(args: {
  conversations: Pick<Conversation, 'id' | 'title' | 'updatedAt' | 'messages'>[];
  sourceConversationId: string;
  sourceMessageIds?: string[];
  maxChars?: number;
}): MemorySourceOpenResult | null {
  const conversationId = args.sourceConversationId.trim();
  const conversation = args.conversations.find((candidate) => candidate.id === conversationId) ?? null;
  if (!conversation) return null;

  const sourceMessageIds = new Set((args.sourceMessageIds ?? []).map((messageId) => messageId.trim()).filter(Boolean));
  const sourceMessages = sourceMessageIds.size > 0
    ? conversation.messages.filter((message) => sourceMessageIds.has(message.id))
    : conversation.messages.filter((message) => message.role === 'user' || message.role === 'assistant');
  const maxChars = resolvePositiveLimit(args.maxChars, DEFAULT_MEMORY_SOURCE_OPEN_MAX_CHARS);
  const messages: MemorySourceOpenResult['messages'] = [];
  let usedChars = 0;
  let truncated = false;

  for (const message of sourceMessages) {
    const content = message.content.trim();
    if (!content) continue;
    const remaining = maxChars - usedChars;
    if (remaining <= 0) {
      truncated = true;
      break;
    }
    const nextContent = content.length > remaining ? content.slice(0, remaining) : content;
    messages.push({
      id: message.id,
      role: message.role,
      content: nextContent,
      timestamp: message.timestamp
    });
    usedChars += nextContent.length;
    if (nextContent.length < content.length) {
      truncated = true;
      break;
    }
  }

  return {
    conversationId: conversation.id,
    conversationTitle: conversation.title.trim() || '未命名对话',
    updatedAt: conversation.updatedAt,
    messages,
    truncated
  };
}
