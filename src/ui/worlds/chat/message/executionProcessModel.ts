import type { ChatMessage } from '../../../../types/domain';
import type { ExecutionTraceStep } from '../../../../types/domain/executionTrace';

export type ProcessNode =
  | { kind: 'reasoning'; id: string; text: string }
  | { kind: 'tool'; id: string; name: string; argumentsText?: string; received: boolean; receipt?: ChatMessage };

export function buildProcessNodes(message: ChatMessage | undefined, receipts: ChatMessage[], showThinking: boolean): ProcessNode[] {
  const nodes: ProcessNode[] = [];
  const usedReceipts = new Set<string>();
  const usedCalls = new Set<number>();
  const calls = message?.nativeToolCalls ?? [];
  const trace: ExecutionTraceStep[] = message?.executionTrace ?? [];
  function addTool(id: string, name: string, argumentsText: string | undefined, received: boolean, callId?: string) {
    const receipt = callId ? receipts.find(item => !usedReceipts.has(item.id) && item.toolInvocation?.toolCallId === callId) : undefined;
    if (receipt) usedReceipts.add(receipt.id);
    nodes.push({ kind: 'tool', id, name, argumentsText, received, receipt });
  }
  if (showThinking && !trace.some(step => step.kind === 'reasoning') && message?.thinkingText) {
    nodes.push({ kind: 'reasoning', id: 'legacy-reasoning', text: message.thinkingText });
  }
  for (const step of trace) {
    if (step.kind === 'reasoning') {
      if (showThinking && step.text.trim()) nodes.push({ kind: 'reasoning', id: step.id, text: step.text });
      continue;
    }
    const callIndex = step.callId ? calls.findIndex(call => call.id === step.callId)
      : calls.findIndex((call, index) => (call.sourceSpan?.index ?? index) === step.slot && (!step.name || call.name === step.name));
    const call = calls[callIndex];
    if (call) usedCalls.add(callIndex);
    addTool(step.id, call?.name || step.name || '工具调用', call?.argumentsText ?? step.argumentsText,
      step.received || Boolean(call), call?.id ?? step.callId);
  }
  calls.forEach((call, index) => {
    if (!usedCalls.has(index)) addTool('call:' + (call.id ?? index), call.name, call.argumentsText, true, call.id);
  });
  for (const receipt of receipts) {
    if (!receipt.toolInvocation || usedReceipts.has(receipt.id)) continue;
    nodes.push({ kind: 'tool', id: 'receipt:' + receipt.id, name: receipt.toolInvocation.toolName ?? receipt.toolInvocation.title,
      receipt, received: true });
  }
  return nodes;
}
