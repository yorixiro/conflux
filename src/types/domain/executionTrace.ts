/** Presentation-only stream events. Tool receipts remain the authority for execution. */
export type ExecutionTraceStep =
  | { kind: 'reasoning'; id: string; text: string; at: number }
  | { kind: 'tool'; id: string; slot: number; callId?: string; name?: string;
      argumentsText: string; received: boolean; at: number };
