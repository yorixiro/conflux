import { describe, expect, it } from 'vitest';
import { applyProviderRuntimeStreamEvents } from './chatApiCanonicalStreamAccumulator';
import { toAssistantReply, type ReplyAccumulator } from '../provider-runtime/providerRuntimeReplyAccumulator';
describe('ordered execution trace', () => {
  it('keeps one node per call and preserves reasoning boundaries and immutable snapshots', () => {
    const target: ReplyAccumulator = { content: '', thinkingText: '', toolCalls: [] };
    applyProviderRuntimeStreamEvents(target, [
      { type: 'reasoning.delta', mode: 'summary', text: 'first' },
      { type: 'tool_call.start', id: 'one', name: 'searchMemory', index: 0 },
      { type: 'tool_call.delta', id: 'one', argumentsDelta: '{"query":', index: 0 }
    ]);
    const progress = toAssistantReply(target, 'test');
    applyProviderRuntimeStreamEvents(target, [
      { type: 'tool_call.done', id: 'one', name: 'searchMemory', argumentsText: '{"query":"test"}', index: 0 },
      { type: 'reasoning.delta', mode: 'summary', text: 'second' },
      { type: 'tool_call.start', id: 'two', name: 'readMemoryDoc', index: 1 }
    ]);
    expect(target.executionTrace?.map(step => step.kind)).toEqual(['reasoning','tool','reasoning','tool']);
    expect(target.executionTrace?.[1]).toMatchObject({callId:'one',received:true,argumentsText:'{"query":"test"}'});
    expect(progress.executionTrace?.[1]).toMatchObject({received:false,argumentsText:'{"query":'});
  });
});
