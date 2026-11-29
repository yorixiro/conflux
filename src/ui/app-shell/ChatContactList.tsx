import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChatMessage, Conversation, Persona } from '../../types/domain';
import type { ConversationCardSummary } from '../../app/collection/conversationCardSummary';
import type { AppReplyNotification } from '../../stores/spaceStoreTypes';
import { readConversationMessages } from '../../stores/chat';
import { useI18n } from '../../i18n';
import { collectionRelativeDateLabel } from '../collection/collectionUtils';
import { PersonaAvatar } from '../collaborator/PersonaAvatar';
import { Icon } from '../Icon';

type ContactPreview = { conversationId: string; text: string; at: number };
type Props = {
  collaborators: Persona[];
  summaries: ConversationCardSummary[];
  sourceConversations?: Conversation[];
  loadedIds?: string[];
  unreadIds?: readonly string[];
  notifications?: AppReplyNotification[];
  onOpenConversation: (id: string) => void;
  onSelectCollaborator: (id: string) => void;
  onCreateCustomCollaborator: () => void;
  onCreateCollaboratorFromBuilder: () => void;
  onCreateConversationForCollaborator?: (id: string) => void;
  onEditCollaborator: (id: string) => void;
};

export function latestContactMessage(messages: ChatMessage[]) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if ((message.role === 'user' || message.role === 'assistant') &&
      !message.toolInvocation && message.origin !== 'tool-runtime' &&
      (message.content.trim() || message.attachments?.length)) return message;
  }
  return undefined;
}

function previewOf(conversationId: string, messages: ChatMessage[]): ContactPreview | null {
  const message = latestContactMessage(messages);
  if (!message) return null;
  const text = message.content.replace(/\s+/g, ' ').trim() || '[附件]';
  return { conversationId, text: (message.role === 'user' ? '你：' : '') + text.slice(0, 180), at: message.timestamp };
}

export function ChatContactList({
  collaborators, summaries, sourceConversations, loadedIds, unreadIds, notifications,
  onOpenConversation, onSelectCollaborator, onCreateCustomCollaborator,
  onCreateCollaboratorFromBuilder, onCreateConversationForCollaborator, onEditCollaborator
}: Props) {
  const { language } = useI18n();
  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [storedPreviews, setStoredPreviews] = useState<Record<string, ContactPreview | null>>({});
  const previewCache = useRef(new Map<string, { updatedAt: number; preview: ContactPreview | null }>());
  const candidates = useMemo(() => {
    const grouped = new Map<string, ConversationCardSummary[]>();
    for (const summary of summaries) {
      if (!summary.collaboratorId) continue;
      const list = grouped.get(summary.collaboratorId) ?? [];
      list.push(summary);
      grouped.set(summary.collaboratorId, list);
    }
    for (const list of grouped.values()) list.sort((a,b) => b.updatedAt - a.updatedAt);
    return grouped;
  }, [summaries]);
  const sourceById = useMemo(() => new Map(sourceConversations?.map(item => [item.id, item]) ?? []), [sourceConversations]);
  const loaded = useMemo(() => new Set(loadedIds ?? []), [loadedIds]);

  // Read the latest conversation body only when it was not loaded into the chat store.
  // Do not hydrate historical conversations into the app state just to display a preview.
  useEffect(() => {
    if (!sourceConversations || !loadedIds) return;
    let cancelled = false;
    const read = async () => {
      const next: Record<string, ContactPreview | null> = {};
      for (const [owner, list] of candidates) {
        if (cancelled) return;
        for (const summary of list) {
          const source = sourceById.get(summary.id);
          try {
            let preview: ContactPreview | null;
            const cached = previewCache.current.get(summary.id);
            if (loaded.has(summary.id) && source) {
              preview = previewOf(summary.id, source.messages);
            } else if (cached?.updatedAt === summary.updatedAt) {
              preview = cached.preview;
            } else {
              const messages = await readConversationMessages(summary.id);
              if (cancelled) return;
              preview = previewOf(summary.id, messages);
              previewCache.current.set(summary.id, { updatedAt: summary.updatedAt, preview });
            }
            if (preview) { next[owner] = preview; break; }
          } catch {
            if (cancelled) return;
            // Leave unreadable previews unavailable rather than inventing a message.
          }
        }
        if (!(owner in next)) next[owner] = null;
      }
      if (!cancelled) setStoredPreviews(next);
    };
    void read();
    return () => { cancelled = true; };
  }, [candidates, sourceById, loaded, sourceConversations, loadedIds]);

  const rows = collaborators.map(persona => {
    const list = candidates.get(persona.id) ?? [];
    const newest = list[0];
    const newestNotice = notifications?.filter(n => n.collaboratorId === persona.id)
      .sort((a,b) => b.createdAt-a.createdAt)[0];
    const unread = list.find(item => unreadIds?.includes(item.id));
    const directPreview = list.filter(item => loaded.has(item.id))
      .map(item => previewOf(item.id, sourceById.get(item.id)?.messages ?? []))
      .filter((item): item is ContactPreview => Boolean(item))
      .sort((a,b) => b.at-a.at)[0] ?? null;
    const savedPreview = storedPreviews[persona.id];
    const cached = savedPreview && list.some(item => item.id === savedPreview.conversationId) && !loaded.has(savedPreview.conversationId) ? savedPreview : null;
    const fallback = !sourceConversations && newest?.messageCount
      ? { conversationId: newest.id, text: newest.latestExcerpt, at: newest.updatedAt } : null;
    const noticePreview = newestNotice
      ? { conversationId: newestNotice.conversationId, text: newestNotice.preview, at: newestNotice.createdAt } : null;
    const preview = [directPreview, cached, fallback, noticePreview].filter((item): item is ContactPreview => Boolean(item))
      .sort((a,b) => b.at-a.at)[0] ?? null;
    const hasUnread = unreadIds ? Boolean(unread) : Boolean(newestNotice);
    return { persona, preview, hasUnread,
      target: unread?.id ?? (hasUnread ? newestNotice?.conversationId : undefined) ?? preview?.conversationId ?? newest?.id };
  }).sort((a,b) => Number(Boolean(b.persona.pinnedAt))-Number(Boolean(a.persona.pinnedAt))
    || (b.preview?.at ?? 0)-(a.preview?.at ?? 0) || a.persona.name.localeCompare(b.persona.name, 'zh-Hans-CN'));
  const needle = query.trim().toLowerCase();
  const visible = rows.filter(row => !needle || row.persona.name.toLowerCase().includes(needle) || row.preview?.text.toLowerCase().includes(needle));

  return (
    <section className="chat-contact-list" aria-label="AI 通讯录">
      <header className="chat-contact-toolbar">
        <label className="chat-contact-search">
          <Icon name="search" size={18} />
          <input aria-label="搜索对话" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索" />
        </label>
        <button className="chat-contact-icon" type="button" aria-label="新建角色" title="新建角色"
          aria-expanded={createOpen} onClick={() => { setCreateOpen(!createOpen); setMenuId(null); }}>
          <Icon name="plus" size={22} />
        </button>
      </header>
      {createOpen && <div className="chat-contact-actions">
        <button type="button" onClick={() => { setCreateOpen(false); onCreateCustomCollaborator(); }}>新建角色</button>
        <button type="button" onClick={() => { setCreateOpen(false); onCreateCollaboratorFromBuilder(); }}>人设生成器</button>
      </div>}
      <div className="chat-contact-rows" role="list" aria-label="对话列表">
        {visible.map(({ persona, preview, hasUnread, target }) => (
          <div className="chat-contact-row" key={persona.id} role="listitem">
            <div className="chat-contact-row-main">
              <button type="button" className="chat-contact-open"
                aria-label={`和${persona.name}聊天${hasUnread ? '，有新消息' : ''}`}
                onClick={() => { if (target) onOpenConversation(target); else onSelectCollaborator(persona.id); }}>
                <span className="chat-contact-avatar">
                  <PersonaAvatar role="assistant" seed={persona.id} assetId={persona.assistantAvatarAssetId}
                    iconId={persona.assistantAvatarIconId} shape={persona.assistantAvatarShape} size={46} />
                  {hasUnread && <span className="chat-contact-unread" aria-label="新消息" />}
                </span>
                <span className="chat-contact-copy">
                  <span className="chat-contact-name"><strong>{persona.name}</strong>
                    {preview && Number.isFinite(preview.at) && <time dateTime={new Date(preview.at).toISOString()}>{collectionRelativeDateLabel(preview.at, language)}</time>}
                  </span>
                  <span className="chat-contact-preview">{preview?.text ?? (target ? '暂无消息预览' : '还没有对话')}</span>
                </span>
              </button>
              <button className="chat-contact-icon chat-contact-more" type="button" aria-label={`${persona.name}的更多操作`}
                aria-expanded={menuId === persona.id} onClick={() => { setMenuId(menuId === persona.id ? null : persona.id); setCreateOpen(false); }}>
                <Icon name="more" size={18} />
              </button>
            </div>
            {menuId === persona.id && <div className="chat-contact-actions">
              {onCreateConversationForCollaborator && <button type="button" onClick={() => { setMenuId(null); onCreateConversationForCollaborator(persona.id); }}>新建对话</button>}
              <button type="button" onClick={() => { setMenuId(null); onEditCollaborator(persona.id); }}>角色设置</button>
            </div>}
          </div>
        ))}
        {!visible.length && <p className="chat-contact-empty">{needle ? '没有找到匹配的对话' : '还没有角色，点击右上角创建。'}</p>}
      </div>
    </section>
  );
}
