import { describe, expect, it, vi } from 'vitest';
import type { ChatMessage, Conversation, PersonaConversationSummary } from '../types/domain';
import {
  openConversationMemorySource,
  searchCollaboratorMemoryCatalog,
  searchCollaboratorMemorySources
} from './memoryToolSearch';

function message(id: string, role: ChatMessage['role'], content: string, timestamp: number): ChatMessage {
  return { id, role, content, timestamp };
}

function conversation(seed: Partial<Conversation> & Pick<Conversation, 'id' | 'messages'>): Conversation {
  return {
    title: seed.id,
    collaboratorId: 'pharos',
    pinnedAt: null,
    updatedAt: 10,
    ...seed
  };
}

function summary(seed: Partial<PersonaConversationSummary> & Pick<PersonaConversationSummary, 'id' | 'content'>): PersonaConversationSummary {
  return {
    kind: 'recent_topic',
    title: seed.id,
    sequence: 1,
    sourceConversationIds: ['old'],
    sourceMessageIds: ['old-user'],
    sourceCharCount: 100,
    generator: 'small_model',
    generatedAt: 1,
    updatedAt: 1,
    ...seed
  };
}

describe('memoryToolSearch', () => {
  it('returns summary and source candidates without opening full source text', () => {
    const result = searchCollaboratorMemorySources({
      query: '智齿牙龈肿痛',
      maxResults: 3,
      summaries: [
        summary({
          id: 'wisdom-summary',
          title: '她最近在长智齿',
          content: '她最近长智齿，牙龈肿痛，需要提醒看牙医。'
        })
      ],
      conversations: [
        conversation({
          id: 'old',
          messages: [
            message('old-user', 'user', '我最近长智齿，牙龈肿痛，但是一直拖着没去牙医。', 1),
            message('old-assistant', 'assistant', '那这次要认真处理，不要硬扛。', 2)
          ]
        })
      ],
      activeConversationId: 'active',
      currentCollaboratorId: 'pharos'
    });

    expect(result.summaries).toEqual([
      expect.objectContaining({
        id: 'wisdom-summary',
        sourceConversationIds: ['old'],
        sourceMessageIds: ['old-user']
      })
    ]);
    expect(result.sources).toEqual([
      expect.objectContaining({
        conversationId: 'old',
        sourceMessageIds: ['old-user', 'old-assistant']
      })
    ]);
  });

  it('opens only requested memory source messages and marks truncation', () => {
    const opened = openConversationMemorySource({
      sourceConversationId: 'old',
      sourceMessageIds: ['old-user'],
      maxChars: 5,
      conversations: [
        conversation({
          id: 'old',
          messages: [
            message('old-user', 'user', '这是一段需要回读的原文。', 1),
            message('old-assistant', 'assistant', '不应该一起打开。', 2)
          ]
        })
      ]
    });

    expect(opened).toEqual(expect.objectContaining({
      conversationId: 'old',
      truncated: true,
      messages: [expect.objectContaining({
        id: 'old-user',
        content: '这是一段需'
      })]
    }));
  });

  it('filters source candidates by 上个月 and keeps exact source time', () => {
    const now = new Date(2026, 11, 4, 19, 0).getTime();
    const november = new Date(2026, 10, 18, 21, 30).getTime();
    const december = new Date(2026, 11, 2, 9, 0).getTime();
    const result = searchCollaboratorMemorySources({
      query: '上个月 万事达借记卡',
      now,
      conversations: [
        conversation({
          id: 'november',
          updatedAt: november,
          messages: [message('november-user', 'user', '为了 3DS 支付讨论过万事达借记卡。', november)]
        }),
        conversation({
          id: 'december',
          updatedAt: december,
          messages: [message('december-user', 'user', '这个月再次提到万事达借记卡。', december)]
        })
      ],
      currentCollaboratorId: 'pharos'
    });

    expect(result.timeRange?.label).toBe('上个月（2026年11月）');
    expect(result.sources).toEqual([
      expect.objectContaining({
        conversationId: 'november',
        updatedAt: november
      })
    ]);
  });

  it('loads lazy conversation bodies in small batches for explicit memory search', async () => {
    const sourceTime = new Date(2026, 10, 18, 21, 30).getTime();
    const loadConversationMessages = vi.fn(async (conversationId: string) => [
      message(`${conversationId}-user`, 'user', '当时决定办理支持 3DS 的万事达借记卡。', sourceTime)
    ]);
    const result = await searchCollaboratorMemoryCatalog({
      query: '上个月 万事达借记卡',
      now: new Date(2026, 11, 4, 19, 0).getTime(),
      conversations: [conversation({
        id: 'lazy-old',
        updatedAt: sourceTime,
        messages: []
      })],
      currentCollaboratorId: 'pharos',
      loadConversationMessages
    });

    expect(loadConversationMessages).toHaveBeenCalledWith('lazy-old');
    expect(result.sources).toEqual([
      expect.objectContaining({
        conversationId: 'lazy-old',
        sourceMessageIds: ['lazy-old-user']
      })
    ]);
  });
});
