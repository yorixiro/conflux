import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ChatMessage } from '../../../../types/domain';
import { getLiveToolInvocations, subscribeLiveToolInvocations } from '../../../../app/chat/liveToolInvocations';
import { Icon } from '../../../Icon';
import { toolStatusLabel } from '../chatToolLabels';
import { buildProcessNodes, type ProcessNode } from './executionProcessModel';
import '../../../../styles/thinking-dialog.css';
import './execution-process.css';

type Props = {
  message?: ChatMessage;
  receipts: ChatMessage[];
  live: boolean;
  showThinking: boolean;
  renderReceipt: (message: ChatMessage) => ReactNode;
};

function nodeStatus(node: Extract<ProcessNode, {kind:'tool'}>, live: boolean, active: ReadonlySet<string>, stopReason?: ChatMessage['executionStopReason']) {
  const invocation = node.receipt?.toolInvocation;
  if (invocation) {
    if (invocation.status === 'running' && !active.has(invocation.id) && !live) {
      return { label: '执行中断 · 结果未知', tone: 'warning', running: false };
    }
    return { label: invocation.status === 'preview' ? '等待确认' : toolStatusLabel(invocation.status),
      tone: invocation.status === 'failed' ? 'error' : invocation.status === 'preview' ? 'warning' : 'normal',
      running: invocation.status === 'running' };
  }
  return { label: live ? (node.received ? '等待执行' : '接收参数') : stopReason === 'cancelled' ? '已停止 · 无执行回执' : stopReason === 'interrupted' ? '请求中断 · 无执行回执' : '无执行回执',
    tone: live ? 'normal' : 'warning', running: live && !node.received };
}
function formatArguments(text: string) {
  try { return JSON.stringify(JSON.parse(text), null, 2); } catch { return text; }
}
export function ExecutionProcess({ message, receipts, live, showThinking, renderReceipt }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const followBottom = useRef(true);
  const active = useSyncExternalStore(subscribeLiveToolInvocations, getLiveToolInvocations, getLiveToolInvocations);
  const nodes = buildProcessNodes(message, receipts, showThinking);
  const tools = nodes.filter((node): node is Extract<ProcessNode,{kind:'tool'}> => node.kind === 'tool');
  const pending = tools.find(node => nodeStatus(node, live, active, message?.executionStopReason).running);
  const waiting = tools.find(node => node.receipt?.toolInvocation?.status === 'preview');
  const failed = tools.some(node => nodeStatus(node, live, active, message?.executionStopReason).tone === 'error');
  const latest = pending ?? waiting ?? tools[tools.length - 1];
  useEffect(() => {
    if (!open || !followBottom.current || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [open, live, message?.executionTrace, receipts, active]);
  useEffect(() => {
    const dialog = ref.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  const portalHost = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('.app-shell.chat');
  if (!nodes.length) return null;
  return <>
    <button type="button" className="execution-process-trigger thinking-inline-trigger" onClick={event => { event.stopPropagation(); followBottom.current = live || Boolean(pending); setOpen(true); }}
      aria-haspopup="dialog">
      <span className="execution-process-trigger-copy">
        <strong>{tools.length ? '执行过程' : '思考过程'}</strong>
        {latest && (live || pending || waiting || failed) ? <small>{latest.receipt?.toolInvocation?.title || latest.name} · {nodeStatus(latest, live, active, message?.executionStopReason).label}</small> : null}
      </span>
      {pending || live ? <span className="execution-process-pulse" aria-label="处理中" /> : failed ? <span className="execution-process-error">失败</span> : null}
      {tools.length ? <small>{tools.length} 项</small> : null}
      <Icon name="chevron" size={16} />
    </button>
    {open && portalHost ? createPortal(
      <dialog ref={ref} className="execution-process-dialog thinking-summary-sheet" aria-label="思考与执行过程"
        onCancel={event => { event.preventDefault(); setOpen(false); }}
        onClick={event => { event.stopPropagation(); if (event.currentTarget === event.target) setOpen(false); }}>
        <section className="execution-process-sheet">
          <header className="thinking-summary-topbar">
            <span className="thinking-summary-spacer" aria-hidden="true" />
            <div className="thinking-summary-title"><strong>思考与执行</strong></div>
            <button type="button" className="thinking-summary-close" aria-label="关闭" onClick={() => setOpen(false)}><Icon name="x" size={18} /></button>
          </header>
          <div className="execution-process-scroll" ref={scrollRef} onScroll={event => {
            const el = event.currentTarget;
            followBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
          }}>
            {nodes.map(node => {
              if (node.kind === 'reasoning') return <article key={node.id} className="execution-process-node">
                <div className="execution-process-node-head"><span className="execution-process-dot" /><strong>思考</strong></div>
                <div className="execution-process-reasoning thinking-summary-thought-body">{node.text}</div>
              </article>;
              const status = nodeStatus(node, live, active, message?.executionStopReason);
              const invocation = node.receipt?.toolInvocation;
              const duration = invocation?.startedAt !== undefined && invocation.finishedAt !== undefined
                ? Math.max(0, invocation.finishedAt - invocation.startedAt) : null;
              const stale = invocation?.status === 'running' && !status.running;
              const structured = invocation?.webSearch ?? invocation?.webPageRead ?? invocation?.mcpResult?.structuredContent;
              return <article key={node.id} className="execution-process-node">
                <div className="execution-process-node-head">
                  <span className={status.running ? 'execution-process-dot execution-process-pulse' : 'execution-process-dot'} />
                  <strong>{invocation?.title || node.name}</strong>
                  <small className={'execution-process-' + status.tone}>{status.label}{duration !== null ? ' · ' + (duration / 1000).toFixed(1) + 's' : ''}</small>
                </div>
                <div className={`thinking-summary-tool-card execution-process-tool-card ${invocation?.status ?? ""}`}>
                {node.argumentsText ? <details className="execution-process-args"><summary>参数</summary><pre>{formatArguments(node.argumentsText)}</pre></details> : null}
                {node.receipt && !stale ? renderReceipt(node.receipt) : stale ? <p className="execution-process-reasoning">未收到最终结果，请确认操作是否已生效。</p> : null}
                {structured !== undefined ? <details className="execution-process-args"><summary>结构化结果</summary><pre>{JSON.stringify(structured, null, 2)}</pre></details> : null}
                </div>
              </article>;
            })}
          </div>
        </section>
      </dialog>, portalHost) : null}
  </>;
}
