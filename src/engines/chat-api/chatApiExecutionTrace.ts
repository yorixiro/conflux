import type { OpenAiToolCallAccumulator, ReplyAccumulator } from '../provider-runtime/providerRuntimeReplyAccumulator';

export function appendReasoningTrace(target: ReplyAccumulator, text: string) {
  if (!text) return;
  const trace = target.executionTrace ??= [];
  const last = trace[trace.length - 1];
  if (last?.kind === 'reasoning') last.text += text;
  else trace.push({ kind: 'reasoning', id: 'reasoning:' + trace.length, text, at: Date.now() });
}

export function recordToolTrace(target: ReplyAccumulator, slot: number, call: OpenAiToolCallAccumulator, received: boolean) {
  const trace = target.executionTrace ??= [];
  const previous = trace.find(step => step.kind === 'tool' && step.slot === slot);
  if (previous?.kind === 'tool') {
    previous.callId = call.id;
    previous.name = call.name;
    previous.argumentsText = call.argumentsText;
    previous.received ||= received;
  } else {
    trace.push({ kind: 'tool', id: 'tool:' + slot, slot, callId: call.id, name: call.name,
      argumentsText: call.argumentsText, received, at: Date.now() });
  }
}
