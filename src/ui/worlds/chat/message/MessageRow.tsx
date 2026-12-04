import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { resolveMessageReactions, type ChatReactionEmoji } from '../../../../app/chat/messageDecorations';
import { buildCardReference } from '../../../../app/collection/codeCollectionSource';
import { resolveAssistantStreamingChrome, type ChatMessageLifecycle } from '../../../../app/chat/chatStreamingDisplay';
import type { CodeCardActionMode, CodeCardMessageProgress } from '../../../../app/chat/chatDerivedState';
import type { AvatarDisplaySize, AvatarIconId, AvatarShape, ChatAttachment, ChatCardReference, ChatMessage, ChatMessageVoiceCache, CodeCard } from '../../../../types/domain';
import { PersonaAvatar } from '../../../collaborator/PersonaAvatar';
import { resolveChatAvatarSize } from '../../../collaborator/avatarDisplaySize';
import { Icon } from '../../../Icon';
import { selectionHaptic } from '../../../haptics';
import { ChatAttachmentStrip } from '../ChatAttachmentStrip';
import type { ChatEditingState } from '../context/ChatUiState';
import { resolveCodeCardActionCopy, resolveMessageRowRoleClass } from '../messageRowMeta';
import { useI18n } from '../../../../i18n';
import { buildMessageCycleAttrs, buildUserBubbleCycleAttrs } from '../userBubbleCycles';
import { MessageActions, type MessageTaskReceiptAction } from './MessageActions';
import { MessageCardReference } from './MessageCardReference';
import { MessageContent } from './MessageContent';
import { MessageEditInline } from './MessageEditInline';
import { MessageMeta } from './MessageMeta';
import { MessageTokenUsage } from './MessageTokenUsage';
import { MessageGeneratedImages } from './MessageGeneratedImages';
import { MessageMemoryRecallCard } from './MessageMemoryRecallCard';
import { MessageToolEvent } from './MessageToolEvent';
import { ExecutionProcess } from './ExecutionProcess';
import { isProjectedCodeToolName } from './projectedCodeTools';
import { buildAssistantSpeechText } from './messageSpeechText';
import {
  buildVisibleToolProductCardMessageIds,
  nextToolProductCardActivationBlockedUntil,
  shouldBlockToolProductCardActivation
} from './toolProductCards';

export type MessageLifecycleState = ChatMessageLifecycle;

export type MessageRowState = {
  editing: ChatEditingState;
  isFocused: boolean;
  lifecycle: MessageLifecycleState;
  isThinkingCollapsed: boolean;
  isCodeExpanded: boolean;
  canEdit: boolean;
  canEditAssistant: boolean;
  canRetry: boolean;
  canDelete: boolean;
  codeCardActionMode: CodeCardActionMode;
  codeCardProgress: CodeCardMessageProgress | null;
  messageCycleIndex: number | null;
};

export type MessageRowActions = {
  removeEditingAttachment: (attachmentId: string) => void;
  updateEditingDraft: (value: string) => void;
  commitEdit: (message: ChatMessage) => Promise<void>;
  cancelEdit: () => void;
  toggleThinkingCollapsed: (messageId: string) => void;
  openThinkingSummary: (message: ChatMessage) => void;
  saveImageAttachment: (message: ChatMessage, attachment: ChatAttachment) => void;
  toggleCodeExpanded: (messageId: string) => void;
  applyCustomCss: (css: string) => void;
  codeCardAction: (message: ChatMessage) => void;
  retry: (message: ChatMessage) => Promise<void>;
  editMessage: (message: ChatMessage) => void;
  deleteMessage: (message: ChatMessage) => Promise<void>;
  toggleFavoriteMessage: (message: ChatMessage) => Promise<void>;
  toggleMessageReaction: (message: ChatMessage, emoji: ChatReactionEmoji) => Promise<void>;
  editAssistantMessage: (message: ChatMessage, content: string) => void;
  cacheAssistantSpeech: (message: ChatMessage, voiceCache: ChatMessageVoiceCache) => void;
  forkFromMessage: (message: ChatMessage) => void;
  applyToolPreview: (message: ChatMessage) => void;
  saveToolPreview: (message: ChatMessage) => void;
  rollbackToolPreview: (message: ChatMessage) => void;
  openToolbox: () => void;
  openCodeCard: (cardId: string) => void;
  runCodeCard: (card: CodeCard) => void;
  setCommandStatus: (text: string, isError?: boolean) => void;
};

type MessageRowProps = {
  message: ChatMessage;
  resolvedCardReference?: ChatCardReference | null;
  fallbackAssistantName: string;
  assistantAvatarUrl: string | null;
  assistantAvatarIconId: AvatarIconId | null;
  assistantAvatarShape: AvatarShape;
  assistantAvatarSize: AvatarDisplaySize;
  assistantSigilSeed: string | null;
  showChatAvatars: boolean;
  showThinking: boolean;
  state: MessageRowState;
  actions: MessageRowActions;
  userAvatarUrl: string | null;
  userAvatarIconId: AvatarIconId | null;
  userAvatarShape: AvatarShape;
  userAvatarSize: AvatarDisplaySize;
  toolMessages?: ChatMessage[];
  codeCardsById: Record<string, CodeCard>;
  userBubbleIndex?: number;
  hideRepeatedMemoryEvidence?: boolean;
  isAssistantContinuation?: boolean;
  isTerminalAssistantInUserTurn?: boolean;
  taskReceiptAction?: MessageTaskReceiptAction | null;
};

function MessageRowComponent({
  message,
  resolvedCardReference,
  fallbackAssistantName,
  assistantAvatarUrl,
  assistantAvatarIconId,
  assistantAvatarShape,
  assistantAvatarSize,
  assistantSigilSeed,
  showChatAvatars,
  showThinking,
  state,
  actions,
  userAvatarUrl,
  userAvatarIconId,
  userAvatarShape,
  userAvatarSize,
  toolMessages = [],
  codeCardsById,
  userBubbleIndex,
  hideRepeatedMemoryEvidence = false,
  isAssistantContinuation = false,
  isTerminalAssistantInUserTurn = true,
  taskReceiptAction = null
}: MessageRowProps) {
  const { t } = useI18n();
  const isToolEvent = Boolean(message.toolInvocation);
  const isAssistantReply = message.role === 'assistant' && !isToolEvent;
  const isUserMessage = message.role === 'user' && !isToolEvent;
  const isPlainSystemMessage = message.role === 'system' && !isToolEvent;
  const sandboxToolInvocation = toolMessages.find((toolMessage) => toolMessage.toolInvocation?.kind === 'runCode')?.toolInvocation ?? null;
  const hasProjectedCodeToolEvent = toolMessages.some((toolMessage) => {
    const tool = toolMessage.toolInvocation;
    return Boolean(tool && isProjectedCodeToolName(tool.kind));
  });
  const isStreamingLike = state.lifecycle === 'streaming-stage' || state.lifecycle === 'streaming-live';
  const streamingChrome = resolveAssistantStreamingChrome({
    message,
    lifecycle: state.lifecycle,
    showThinking
  });
  const showStreamingPrelude = streamingChrome.showPrelude;
  const showStreamingHint = streamingChrome.showHint;
  const showStreamingLive = streamingChrome.showLiveHint;
  const hasExecutionProcess = Boolean(toolMessages.length || message.nativeToolCalls?.length ||
    message.executionTrace?.some(step => step.kind === 'tool' || showThinking) ||
    (showThinking && message.thinkingText));
  const showRecall = !hideRepeatedMemoryEvidence && !isStreamingLike && !state.editing && Boolean(message.memoryEvidence?.items.length);
  const intermediateProcessOnly = isAssistantReply && !isTerminalAssistantInUserTurn && !isStreamingLike
    && hasExecutionProcess && !message.content.trim() && !message.attachments?.length && !resolvedCardReference
    && !state.editing && !taskReceiptAction && !message.isFavorite && resolveMessageReactions(message).length === 0;
  const collapseThinkingProjection =
    hasExecutionProcess || state.isThinkingCollapsed
    || toolMessages.length > 0
    || Boolean(taskReceiptAction)
    || !isTerminalAssistantInUserTurn;
  const shouldShowMeta = showThinking || showChatAvatars;
  const showAssistantMeta =
    shouldShowMeta
    && (!isAssistantContinuation || (showThinking && Boolean(message.thinkingText)))
    && !showChatAvatars;
  const showAssistantChatIdentity = showChatAvatars && !isAssistantContinuation;
  // Continuation replies have no avatar heading. Keep one thinking-only
  // heading when they carry their own reasoning.
  const showContinuationThinkingMeta = showChatAvatars
    && isAssistantContinuation
    && showThinking
    && Boolean(message.thinkingText);
  const assistantAvatarPx = resolveChatAvatarSize(assistantAvatarSize);
  const userAvatarPx = resolveChatAvatarSize(userAvatarSize);
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const longPressTimerRef = useRef<number | null>(null);
  const toolProductCardActivationBlockedUntilRef = useRef(0);
  const { label: codeCardActionLabel, progressLabel: codeCardProgressLabel } = resolveCodeCardActionCopy(
    state.codeCardActionMode,
    state.codeCardProgress,
    t
  );
  const resolvedCodeCard = resolvedCardReference ? codeCardsById[resolvedCardReference.id] ?? null : null;
  const visibleToolProductCardMessageIds = useMemo(
    () => buildVisibleToolProductCardMessageIds(toolMessages),
    [toolMessages]
  );
  const reactionEmojis = resolveMessageReactions(message);
  const speechContent = useMemo(
    () => (isAssistantReply ? buildAssistantSpeechText(message.content) : ''),
    [isAssistantReply, message.content]
  );
  const currentInteractionTimeMs = () => (
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now()
  );
  const markToolReceiptInteraction = () => {
    toolProductCardActivationBlockedUntilRef.current = nextToolProductCardActivationBlockedUntil(
      currentInteractionTimeMs()
    );
  };
  const isToolProductCardActivationBlocked = () => shouldBlockToolProductCardActivation(
    toolProductCardActivationBlockedUntilRef.current,
    currentInteractionTimeMs()
  );
  const runToolProductCardAction = (action: () => void) => {
    if (isToolProductCardActivationBlocked()) return;
    action();
  };
  const renderExecutionReceipt = (toolMessage: ChatMessage) => (
    <MessageToolEvent message={toolMessage} initiallyExpanded
      onSaveImageAttachment={actions.saveImageAttachment}
      onApplyToolPreview={actions.applyToolPreview}
      onSaveToolPreview={actions.saveToolPreview}
      onRollbackToolPreview={actions.rollbackToolPreview}
      onOpenToolbox={actions.openToolbox}
      onInteractionBoundary={markToolReceiptInteraction} />
  );
  const renderToolProductCard = (toolMessage: ChatMessage) => {
    // 生成的图片也是成品：大图挂在回执下面，而不是缩在附件 chip 里
    const tool = toolMessage.toolInvocation;
    const generatedImages = tool && tool.status !== 'failed' && tool.status !== 'running'
      ? (toolMessage.attachments ?? []).filter((attachment) => attachment.kind === 'image')
      : [];
    const imagesNode = generatedImages.length > 0 ? (
      <MessageGeneratedImages
        attachments={generatedImages}
        onSave={(attachment) => actions.saveImageAttachment(toolMessage, attachment)}
      />
    ) : null;

    const cardNode = (() => {
      if (toolMessages.length > 0 && !visibleToolProductCardMessageIds.has(toolMessage.id)) return null;
      const cardId = tool?.cardId;
      if (!cardId || tool?.status === 'failed') return null;
      const card = codeCardsById[cardId] ?? null;
      if (!card) return null;

      return (
        <MessageCardReference
          reference={buildCardReference(card, 'continue')}
          card={card}
          tone="created"
          onOpen={() => runToolProductCardAction(() => actions.openCodeCard(card.id))}
          onRun={() => runToolProductCardAction(() => actions.runCodeCard(card))}
        />
      );
    })();

    if (!imagesNode && !cardNode) return null;
    return (
      <>
        {imagesNode}
        {cardNode}
      </>
    );
  };
  const messageActions = (isAssistantReply || isUserMessage) && !state.editing ? (
    <MessageActions
      canCopyMessage={!isStreamingLike && Boolean(message.content.trim())}
      canDecorate={!isStreamingLike}
      isFavorite={Boolean(message.isFavorite)}
      reactionEmojis={reactionEmojis}
      onToggleFavorite={() => { void actions.toggleFavoriteMessage(message); }}
      onToggleReaction={(emoji) => { void actions.toggleMessageReaction(message, emoji); }}
      canEditUser={state.canEdit}
      canDelete={state.canDelete}
      menuOpen={actionMenuOpen}
      onMenuOpenChange={setActionMenuOpen}
      onEditUser={() => actions.editMessage(message)}
      onDelete={() => void actions.deleteMessage(message)}
      canOpenThinkingSummary={false}
      canRetryAssistant={state.canRetry}
      canEditAssistant={state.canEditAssistant}
      canForkAssistant={state.canEditAssistant}
      taskReceiptAction={taskReceiptAction}
      codeCardActionLabel={codeCardActionLabel}
      codeCardActionMode={state.codeCardActionMode}
      codeCardProgressLabel={codeCardProgressLabel}
      isThinkingActive={isStreamingLike}
      messageContent={message.content}
      speechContent={speechContent}
      speechCache={message.voiceCache ?? null}
      role={message.role === 'assistant' ? 'assistant' : 'user'}
      onSetCommandStatus={actions.setCommandStatus}
      onCodeCardAction={() => actions.codeCardAction(message)}
      onOpenThinkingSummary={() => actions.openThinkingSummary(message)}
      onRetryLatestAssistant={() => void actions.retry(message)}
      onEditAssistant={(content) => actions.editAssistantMessage(message, content)}
      onSpeechCacheReady={(voiceCache) => actions.cacheAssistantSpeech(message, voiceCache)}
      onForkAssistant={() => actions.forkFromMessage(message)}
    />
  ) : null;
  useEffect(() => () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
    }
  }, []);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current === null) return;
    window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = null;
  };

  const canOpenBubbleMenu = (isUserMessage || isAssistantReply) && !state.editing && !isStreamingLike;
  const isInteractiveBubbleChild = (target: EventTarget | null) =>
    target instanceof Element && Boolean(target.closest('a, button, input, textarea, select, [contenteditable="true"]'));

  const openBubbleActionMenu = () => {
    if (!canOpenBubbleMenu) return;
    void selectionHaptic();
    setActionMenuOpen(true);
  };

  const handleBubblePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canOpenBubbleMenu || isInteractiveBubbleChild(event.target)) return;
    if (event.pointerType === 'mouse') return;
    clearLongPressTimer();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      openBubbleActionMenu();
    }, 360);
  };

  const handleBubbleContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    if (!canOpenBubbleMenu || isInteractiveBubbleChild(event.target)) return;
    event.preventDefault();
    openBubbleActionMenu();
  };
  const handleBubbleKeyboardMenu = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!canOpenBubbleMenu || event.target !== event.currentTarget) return;
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault();
      openBubbleActionMenu();
    }
  };

  const messageBubble = (
    <div
      className={`bubble-frame ${message.role === 'assistant' ? 'assistant' : 'user'} ${state.editing ? 'editing' : ''} ${state.lifecycle} ${showStreamingPrelude ? 'streaming-prelude' : ''} ${actionMenuOpen ? 'action-menu-open' : ''}`}
      onContextMenu={handleBubbleContextMenu}
      onKeyDown={handleBubbleKeyboardMenu}
      tabIndex={canOpenBubbleMenu ? 0 : undefined}
      aria-label={canOpenBubbleMenu ? '消息，长按或打开操作菜单' : undefined}
      onPointerDown={handleBubblePointerDown}
      onPointerUp={clearLongPressTimer}
      onPointerCancel={clearLongPressTimer}
      onPointerLeave={clearLongPressTimer}
      onPointerMove={clearLongPressTimer}
    >
      <div
        className={`bubble ${message.role === 'assistant' ? 'assistant' : 'user'} ${state.editing ? 'editing' : ''}`}
      >
        {state.editing ? (
          <MessageEditInline
            message={message}
            editing={state.editing}
            onRemoveEditingAttachment={actions.removeEditingAttachment}
            onUpdateEditingDraft={actions.updateEditingDraft}
            onCommitEdit={actions.commitEdit}
            onCancelEdit={actions.cancelEdit}
          />
        ) : (
          <>
            <MessageGeneratedImages
              attachments={(message.attachments ?? []).filter((attachment) =>
                attachment.kind === 'image' && attachment.presentation === 'sticker'
              )}
            />
            <ChatAttachmentStrip
              attachments={message.attachments?.filter((attachment) =>
                attachment.kind !== 'image' || attachment.presentation !== 'sticker'
              )}
              tone="message"
              onSaveImage={(attachment) => actions.saveImageAttachment(message, attachment)}
            />
            {resolvedCardReference ? (
              <MessageCardReference
                reference={resolvedCardReference}
                card={resolvedCodeCard}
                onOpen={resolvedCodeCard ? () => actions.openCodeCard(resolvedCodeCard.id) : undefined}
                onRun={resolvedCodeCard ? () => actions.runCodeCard(resolvedCodeCard) : undefined}
              />
            ) : null}
            {showStreamingPrelude ? (
              <>
                <div className="assistant-stage-live" aria-label={t('chat.messageRow.generatingAria')}>
                  <span className="assistant-stage-live-icon" aria-hidden="true">
                    <Icon name="polarisStar" size={16} color="polarisDeepSpace" />
                  </span>
                </div>
                {showStreamingHint ? <div className="assistant-streaming-hint" aria-hidden="true">{t('chat.messageRow.streamingHint')}<span className="assistant-streaming-dots"><span /><span /><span /></span><span className="assistant-streaming-caret" /></div> : null}
              </>
            ) : (
              <>
                <MessageContent
                  message={message}
                  codeCardActionMode={state.codeCardActionMode}
                  isCodeExpanded={state.isCodeExpanded}
                  sandboxToolInvocation={sandboxToolInvocation}
                  hasProjectedCodeToolEvent={hasProjectedCodeToolEvent}
                  hasResolvedToolEvent={toolMessages.length > 0}
                  collapseThinkingProjection={collapseThinkingProjection}
                  showThinking={showThinking}
                  preferInlineCode={showStreamingLive}
                  smoothStreamingText={showStreamingLive}
                  onToggleCodeExpanded={() => actions.toggleCodeExpanded(message.id)}
                  onApplyCustomCss={actions.applyCustomCss}
                />
                {showStreamingHint ? <div className="assistant-streaming-hint" aria-hidden="true">{t('chat.messageRow.streamingHint')}<span className="assistant-streaming-dots"><span /><span /><span /></span><span className="assistant-streaming-caret" /></div> : null}
              </>
            )}
          </>
        )}
      </div>
      {!state.editing && (message.isFavorite || reactionEmojis.length > 0) ? (
        <div className="message-reaction-stamps" role="group" aria-label="消息标记与表情回应">
          {message.isFavorite ? <span className="message-favorite-stamp" aria-label="已收藏">★</span> : null}
          {reactionEmojis.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="message-reaction-stamp"
              aria-label={`取消 ${emoji} 回应`}
              title={`取消 ${emoji} 回应`}
              onClick={() => { void actions.toggleMessageReaction(message, emoji as ChatReactionEmoji); }}
            >{emoji}</button>
          ))}
        </div>
      ) : null}
    </div>
  );

  return (
    <div
      className={`msg-row ${resolveMessageRowRoleClass(message, isToolEvent)} ${state.isFocused ? 'focused' : ''}`}
      data-message-id={message.id}
      data-row-state={state.lifecycle}
      style={isAssistantReply && showChatAvatars
        ? { '--message-avatar-gutter': `${assistantAvatarPx + 9}px` } as CSSProperties
        : undefined}
      {...buildUserBubbleCycleAttrs(userBubbleIndex)}
      {...buildMessageCycleAttrs(state.messageCycleIndex)}
    >
      {isToolEvent ? (
        <div className="tool-product-stack">
          <ExecutionProcess receipts={[message]} live={false} showThinking={false}
            renderReceipt={renderExecutionReceipt} />
          {renderToolProductCard(message)}
          <ChatAttachmentStrip attachments={(message.attachments ?? []).filter(item => item.kind !== 'image')}
            tone="message" onSaveImage={attachment => actions.saveImageAttachment(message, attachment)} />
        </div>
      ) : isPlainSystemMessage ? (
        <div className="system-inline-note">{message.content}</div>
      ) : isAssistantReply ? (
        <div className={`message-turn assistant ${showChatAvatars ? 'with-avatar' : ''}`}>
          <div className="message-turn-body assistant">
            <div className="message-turn-stack assistant">
              {showAssistantChatIdentity ? (
                <MessageMeta
                  message={message}
                  fallbackAssistantName={fallbackAssistantName}
                  isThinkingActive={isStreamingLike}
                  onOpenThinkingSummary={actions.openThinkingSummary}
                  showDetails={false}
                  showThinking={showThinking && !hasExecutionProcess}
                />
              ) : null}
              {(showAssistantMeta || showContinuationThinkingMeta) ? (
                <MessageMeta
                  message={message}
                  fallbackAssistantName={fallbackAssistantName}
                  isThinkingActive={isStreamingLike}
                  onOpenThinkingSummary={actions.openThinkingSummary}
                  showIdentity={!isAssistantContinuation && !showChatAvatars}
                  showDetails={!showChatAvatars}
                  showThinking={showThinking && !hasExecutionProcess}
                />
              ) : null}
              <div className="message-turn-bubble-row">
                {showChatAvatars ? (
                  <div
                    className={`message-avatar-slot assistant ${isAssistantContinuation ? 'empty' : ''}`}
                    style={{ width: assistantAvatarPx, minWidth: assistantAvatarPx }}
                  >
                    {!isAssistantContinuation ? (
                      <PersonaAvatar
                        role="assistant"
                        seed={assistantSigilSeed}
                        imageUrl={assistantAvatarUrl}
                        iconId={assistantAvatarIconId}
                        shape={assistantAvatarShape}
                        size={assistantAvatarPx}
                        className="message-avatar"
                      />
                    ) : null}
                  </div>
                ) : null}
                <div className="message-turn-bubble-content">
                  {showRecall || hasExecutionProcess ? (
                    <div className="message-context-receipts">
                      {showRecall && message.memoryEvidence ? <MessageMemoryRecallCard evidence={message.memoryEvidence} /> : null}
                      {hasExecutionProcess ? <ExecutionProcess message={message} receipts={toolMessages}
                        live={isStreamingLike} showThinking={showThinking} renderReceipt={renderExecutionReceipt} /> : null}
                    </div>
                  ) : null}
                  {!intermediateProcessOnly ? messageBubble : null}
                  {toolMessages.length > 0 ? (
                    <div className="assistant-leading-tool-list">
                      {toolMessages.map(toolMessage => <div key={toolMessage.id} className="tool-product-stack">
                        {renderToolProductCard(toolMessage)}
                        <ChatAttachmentStrip attachments={(toolMessage.attachments ?? []).filter(item => item.kind !== 'image')}
                          tone="message" onSaveImage={attachment => actions.saveImageAttachment(toolMessage, attachment)} />
                      </div>)}
                    </div>
                  ) : null}
                  {!isStreamingLike && !state.editing && !intermediateProcessOnly ? (
                    <div className="assistant-message-footer">
                      {messageActions}
                      <MessageTokenUsage message={message} />
                    </div>
                  ) : intermediateProcessOnly ? null : messageActions}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className={`message-turn user ${showChatAvatars ? 'with-avatar' : ''}`}>
          <div className="message-turn-body user">
            <div className="message-turn-stack user">
              {messageBubble}
              {!state.editing ? <div className="user-message-footer">
                <MessageTokenUsage message={message} />
                {messageActions}
              </div> : null}
            </div>
            {showChatAvatars ? (
              <div className="message-avatar-slot user">
                <PersonaAvatar
                  role="user"
                  seed={assistantSigilSeed}
                  imageUrl={userAvatarUrl}
                  iconId={userAvatarIconId}
                  shape={userAvatarShape}
                  size={userAvatarPx}
                  className="message-avatar"
                />
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

function areMessageRowPropsEqual(previous: MessageRowProps, next: MessageRowProps) {
  return (
    previous.message === next.message
    && previous.fallbackAssistantName === next.fallbackAssistantName
    && previous.assistantAvatarUrl === next.assistantAvatarUrl
    && previous.assistantAvatarIconId === next.assistantAvatarIconId
    && previous.assistantAvatarShape === next.assistantAvatarShape
    && previous.assistantAvatarSize === next.assistantAvatarSize
    && previous.assistantSigilSeed === next.assistantSigilSeed
    && previous.showChatAvatars === next.showChatAvatars
    && previous.showThinking === next.showThinking
    && previous.userAvatarUrl === next.userAvatarUrl
    && previous.userAvatarIconId === next.userAvatarIconId
    && previous.userAvatarShape === next.userAvatarShape
    && previous.userAvatarSize === next.userAvatarSize
    && previous.toolMessages === next.toolMessages
    && previous.codeCardsById === next.codeCardsById
    && previous.userBubbleIndex === next.userBubbleIndex
    && previous.hideRepeatedMemoryEvidence === next.hideRepeatedMemoryEvidence
    && previous.isAssistantContinuation === next.isAssistantContinuation
    && previous.isTerminalAssistantInUserTurn === next.isTerminalAssistantInUserTurn
    && previous.taskReceiptAction === next.taskReceiptAction
    && previous.message.memoryEvidence === next.message.memoryEvidence
    && previous.state.editing === next.state.editing
    && previous.state.isFocused === next.state.isFocused
    && previous.state.lifecycle === next.state.lifecycle
    && previous.state.isThinkingCollapsed === next.state.isThinkingCollapsed
    && previous.state.isCodeExpanded === next.state.isCodeExpanded
    && previous.state.canEdit === next.state.canEdit
    && previous.state.canEditAssistant === next.state.canEditAssistant
    && previous.state.canRetry === next.state.canRetry
    && previous.state.canDelete === next.state.canDelete
    && previous.state.codeCardActionMode === next.state.codeCardActionMode
    && previous.state.codeCardProgress === next.state.codeCardProgress
    && previous.state.messageCycleIndex === next.state.messageCycleIndex
  );
}

export const MessageRow = memo(MessageRowComponent, areMessageRowPropsEqual);
