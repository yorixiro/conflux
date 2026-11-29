import { createPortal } from 'react-dom';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { inferCodeLanguage, normalizeCodeLanguage } from '../../../engines/codeCardEngine';
import { resolveConversationCollaboratorName } from '../../../engines/conversationOwnership';
import {
  importMemoryReferenceDocFromFile,
  MEMORY_REFERENCE_DOC_ACCEPT
} from '../../../engines/memoryReferenceDocImport';
import { readWorkspaceReferenceDocContent } from '../../../stores/workspaceReferenceDocContentPersistence';
import { classifyWorkspaceImportFile } from '../../../engines/workspaceImportClassification';
import { displayConversationTitle } from '../../../stores/chatStoreTitles';
import { useI18n } from '../../../i18n';
import { CreateActionSheet } from '../../create/CreateActionSheet';
import { Icon } from '../../Icon';
import { isWideLayoutSurface } from '../../../app/shell/appLayoutSurface';
import { useAppLayoutSurface } from '../../app-shell/useAppLayoutSurface';

import { runImpactAction } from '../../haptics';
import { RoomProjectFileTree } from './RoomProjectFileTree';
import type { ResolvedRoomProjectFile } from '../../../engines/roomProjects';
import type { Conversation, Persona, RoomProject, WorkspaceReferenceDoc } from '../../../types/domain';

import { useSwipeDelete } from '../grid/useSwipeDelete';
import { conversationUpdatedLabel, recentConversationCopy } from '../collectionUtils';
import { FileImportControl } from './RoomProjectFileImportControl';
import { RoomProjectSettingsSheet } from './RoomProjectSettingsSheet';
import { RoomProjectDesktopPanel, useRoomProjectComputerStatus, type RoomProjectDesktopProps } from './RoomProjectDesktopPanel';

type RoomProjectFullscreenProps = RoomProjectDesktopProps & {
  project: RoomProject;
  files: ResolvedRoomProjectFile[];
  referenceDocs: WorkspaceReferenceDoc[];
  conversations: Conversation[];
  personas: Persona[];
  activeConversationId: string | null;
  onClose: () => void;
  onOpenFile: (fileId: string) => void;
  onCreateProjectFile: (args: {
    projectId: string;
    filePath: string;
    content?: string;
    language?: string;
    openEditor?: boolean;
  }) => string | null;
  onCreateWorkspaceReference: (args: {
    projectId: string;
    title: string;
    summary?: string;
    content?: string;
  }) => string | null;
  onImportWorkspaceReference: (args: {
    projectId: string;
    title: string;
    summary: string;
    content: string;
  }) => string | null;
  onUpdateWorkspaceReference: (
    docId: string,
    patch: Partial<Pick<WorkspaceReferenceDoc, 'title' | 'summary' | 'content'>>
  ) => void;
  onDeleteWorkspaceReference: (docId: string) => void;
  onCreateProjectChat: () => void;
  onOpenProjectChat: (conversationId: string) => void;
  onDeleteProjectChat: (conversationId: string, title: string) => void;
  onRenameProject: (projectId: string, title: string) => boolean;
  onSetProjectPreviewStateAccess: (projectId: string, assistantReadEnabled: boolean) => boolean;
  onRunProject: (projectId: string) => void;
};

type RoomProjectCompactView = 'conversations' | 'files' | 'references';

function RoomProjectConversationRow({
  conversation,
  personas,
  active,
  onOpen,
  onDelete
}: {
  conversation: Conversation;
  personas: Persona[];
  active: boolean;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const { t, language } = useI18n();
  const collaboratorName = resolveConversationCollaboratorName(conversation, personas);
  const excerpt = recentConversationCopy(conversation, language);
  const title = displayConversationTitle(conversation);
  const swipeDelete = useSwipeDelete();

  return (
    <div
      className={`room-project-conversation-row-shell ${active ? 'active' : ''} ${swipeDelete.open ? 'swipe-open' : ''} ${swipeDelete.dragging ? 'swiping' : ''}`}
      style={swipeDelete.style}
      {...swipeDelete.swipeProps}
    >
      <button
        type="button"
        className="room-project-conversation-row-delete"
        data-swipe-delete-action="true"
        onClick={(event) => {
          runImpactAction(() => {
            swipeDelete.close();
            onDelete();
          }, { element: event.currentTarget });
        }}
        aria-label={t('collection.workspace.deleteConversationAria', { title })}
      >
        {t('collection.workspace.delete')}
      </button>
      <button
        type="button"
        className={`room-project-conversation-row ${active ? 'active' : ''}`}
        onClick={(event) => {
          if (swipeDelete.open) {
            swipeDelete.close();
            return;
          }
          swipeDelete.close();
          runImpactAction(onOpen, { element: event.currentTarget });
        }}
      >
        <span className="room-project-conversation-row-copy">
          <strong>{title}</strong>
          <small>{collaboratorName} · {conversationUpdatedLabel(conversation, language)}</small>
          {excerpt ? <span>{excerpt}</span> : null}
        </span>
        {active ? <span className="room-project-conversation-row-state">{t('collection.workspace.current')}</span> : null}
      </button>
    </div>
  );
}

export function RoomProjectFullscreen({
  project,
  files,
  referenceDocs,
  conversations,
  personas,
  activeConversationId,
  desktopLocalBusy,
  desktopLocalStatus,
  desktopLocalStatusTone,
  desktopCommand,
  desktopCommandArgs,
  desktopCommandBusy,
  desktopCommandResult,
  desktopCommandSessions,
  onClose,
  onOpenFile,
  onCreateProjectFile,
  onCreateWorkspaceReference,
  onImportWorkspaceReference,
  onUpdateWorkspaceReference,
  onDeleteWorkspaceReference,
  onCreateProjectChat,
  onOpenProjectChat,
  onDeleteProjectChat,
  onRenameProject,
  onSetProjectPreviewStateAccess,
  onRunProject,
  onDesktopCommandChange,
  onDesktopCommandArgsChange,
  onRunDesktopProjectCommand,
  onStopDesktopProjectCommand,
  onInspectProjectChanges,
  onSyncProjectFromDisk,
  onSyncProjectToDisk,
  onOpenDesktopLocalSettings
}: RoomProjectFullscreenProps) {
  const { t } = useI18n();
  const appLayoutSurface = useAppLayoutSurface();
  const isWideLayout = isWideLayoutSurface(appLayoutSurface);
  const { desktopLocalAvailable, computerStatus } = useRoomProjectComputerStatus(project);
  const previewStateReadEnabled = project.previewStateAccess?.assistantReadEnabled === true;
  const [titleDraft, setTitleDraft] = useState(project.title);
  const [titleEditing, setTitleEditing] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [referenceMenuOpen, setReferenceMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [importingFiles, setImportingFiles] = useState(false);
  const [importingReferences, setImportingReferences] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [dropBusy, setDropBusy] = useState(false);
  const [dropSummary, setDropSummary] = useState<string | null>(null);
  const [compactView, setCompactView] = useState<RoomProjectCompactView>('files');
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const createMenuRef = useRef<HTMLDivElement | null>(null);
  const referenceMenuRef = useRef<HTMLDivElement | null>(null);
  const createMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const referenceMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    setTitleDraft(project.title);
    setTitleEditing(false);
    setSettingsOpen(false);
  }, [project.id, project.title]);

  useEffect(() => {
    if (!titleEditing) return;
    titleInputRef.current?.focus();
    titleInputRef.current?.select();
  }, [titleEditing]);

  useEffect(() => {
    if (!createMenuOpen && !referenceMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (createMenuRef.current?.contains(target)) return;
      if (referenceMenuRef.current?.contains(target)) return;
      if (createMenuTriggerRef.current?.contains(target)) return;
      if (referenceMenuTriggerRef.current?.contains(target)) return;
      setCreateMenuOpen(false);
      setReferenceMenuOpen(false);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, [createMenuOpen, referenceMenuOpen]);

  useEffect(() => {
    if (!settingsOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [settingsOpen]);

  if (typeof document === 'undefined') return null;

  const importAccept = '.html,.htm,.css,.js,.ts,.tsx,.jsx,.json,.md,.txt,text/*';
  const importLabel = importingFiles ? t('collection.workspace.importingFiles') : t('collection.workspace.importFiles');
  const referenceImportLabel = importingReferences ? t('collection.workspace.importingReferences') : t('collection.workspace.importReferences');
  const projectMetaLabel = t('collection.workspace.metaLabel', {
    files: files.length,
    conversations: conversations.length,
    references: referenceDocs.length
  });
  const entryFile = files.find((file) => file.isEntry) ?? files.find((file) => file.role === 'entry') ?? null;

  const describeFileMeta = (file: ResolvedRoomProjectFile) => {
    const languageLabel = file.language.toUpperCase();
    if (file.isEntry) return t('collection.workspace.fileMetaRunEntry', { language: languageLabel });
    if (file.role === 'entry') return t('collection.workspace.fileMetaEntryRole', { language: languageLabel });
    if (file.role) return `${file.role} · ${languageLabel}`;
    return languageLabel;
  };

  const summarizeReferenceDoc = (doc: WorkspaceReferenceDoc) => {
    const summary = doc.summary.trim();
    if (summary) return summary;
    const content = doc.contentLoaded ? doc.content.trim().replace(/\s+/g, ' ') : '';
    return content ? content.slice(0, 64) : t('collection.workspace.referenceFallbackSummary');
  };

  const nextPinnedReferenceTitle = (file: ResolvedRoomProjectFile) => {
    const baseTitle = file.path.trim() || file.title.trim() || t('collection.workspace.projectFileFallback');
    const existingTitles = new Set(referenceDocs.map((doc) => doc.title.trim()).filter(Boolean));
    if (!existingTitles.has(baseTitle)) return baseTitle;
    for (let index = 2; index < 1000; index += 1) {
      const candidate = t('collection.workspace.referenceTitleVariant', { title: baseTitle, index });
      if (!existingTitles.has(candidate)) return candidate;
    }
    return t('collection.workspace.referenceTitleVariant', { title: baseTitle, index: Date.now() });
  };

  const commitTitle = () => {
    const trimmedTitle = titleDraft.trim();
    if (!trimmedTitle) {
      setTitleDraft(project.title);
      setTitleEditing(false);
      return;
    }
    onRenameProject(project.id, trimmedTitle);
    setTitleEditing(false);
  };

  const nextProjectFilePath = () => {
    const existingPaths = new Set(files.map((file) => file.path));
    if (!existingPaths.has('index.html')) return 'index.html';
    for (let index = 2; index < 1000; index += 1) {
      const candidate = `new-file-${index}.txt`;
      if (!existingPaths.has(candidate)) return candidate;
    }
    return `new-file-${Date.now()}.txt`;
  };

  const handleCreateFile = () => {
    setCreateMenuOpen(false);
    onCreateProjectFile({
      projectId: project.id,
      filePath: nextProjectFilePath(),
      openEditor: true
    });
  };

  const handleCreateReference = () => {
    setReferenceMenuOpen(false);
    const title = window.prompt(
      t('collection.workspace.referenceTitlePrompt'),
      t('collection.workspace.referenceDefaultTitle', { count: referenceDocs.length + 1 })
    )?.trim();
    if (!title) return;
    const content = window.prompt(t('collection.workspace.referenceBodyPrompt'), '') ?? '';
    onCreateWorkspaceReference({
      projectId: project.id,
      title,
      content,
      summary: content.trim().replace(/\s+/g, ' ').slice(0, 96)
    });
  };

  const toggleFileCreateMenu = () => {
    setReferenceMenuOpen(false);
    setCreateMenuOpen((current) => !current);
  };

  const toggleReferenceCreateMenu = () => {
    setCreateMenuOpen(false);
    setReferenceMenuOpen((current) => !current);
  };

  const importProjectFile = async (file: File, openEditor: boolean) => {
    const content = await file.text();
    const language = normalizeCodeLanguage(inferCodeLanguage(content, file.name.split('.').pop()));
    return onCreateProjectFile({ projectId: project.id, filePath: file.name, content, language, openEditor });
  };

  const importReferenceFile = async (file: File) => {
    const { title, summary, content } = await importMemoryReferenceDocFromFile(file);
    return onImportWorkspaceReference({ projectId: project.id, title, summary, content });
  };

  const handleImportFiles = async (nextFiles: FileList | File[]) => {
    const selectedFiles = Array.from(nextFiles);
    setCreateMenuOpen(false);
    if (selectedFiles.length === 0) return;

    try {
      setImportingFiles(true);
      await Promise.all(
        selectedFiles.map(async (file, index) => {
          await importProjectFile(file, selectedFiles.length === 1 && index === 0);
        })
      );
    } finally {
      setImportingFiles(false);
    }
  };

  const handleImportReferences = async (nextFiles: FileList | File[]) => {
    const selectedFiles = Array.from(nextFiles);
    setReferenceMenuOpen(false);
    if (selectedFiles.length === 0) return;

    try {
      setImportingReferences(true);
      await Promise.all(
        selectedFiles.map(async (file) => {
          await importReferenceFile(file);
        })
      );
    } catch (error) {
      window.alert(error instanceof Error ? error.message : t('collection.workspace.referenceImportFailed'));
    } finally {
      setImportingReferences(false);
    }
  };

  const resetDropState = () => {
    dragDepthRef.current = 0;
    setDropActive(false);
  };

  const isFileDrag = (event: DragEvent<HTMLDivElement>) => Array.from(event.dataTransfer.types).includes('Files');

  const importDroppedWorkspaceFiles = async (droppedFiles: File[]) => {
    if (droppedFiles.length === 0) return;

    setDropBusy(true);
    setDropSummary(null);
    const result = {
      projectFiles: 0,
      references: 0,
      skipped: 0,
      failed: 0
    };

    for (const file of droppedFiles) {
      const destination = classifyWorkspaceImportFile(file);
      try {
        if (destination === 'project-file') {
          const createdId = await importProjectFile(file, droppedFiles.length === 1);
          if (createdId) result.projectFiles += 1;
          continue;
        }

        if (destination === 'reference-doc') {
          const createdId = await importReferenceFile(file);
          if (createdId) result.references += 1;
          continue;
        }

        result.skipped += 1;
      } catch {
        result.failed += 1;
      }
    }

    setDropBusy(false);
    if (result.projectFiles > 0) {
      setCompactView('files');
    } else if (result.references > 0) {
      setCompactView('references');
    }

    const importedParts = [
      result.projectFiles > 0 ? t('collection.workspace.dropProjectFileCount', { count: result.projectFiles }) : '',
      result.references > 0 ? t('collection.workspace.dropReferenceCount', { count: result.references }) : ''
    ].filter(Boolean);
    const skippedParts = [
      result.skipped > 0 ? t('collection.workspace.dropSkippedCount', { count: result.skipped }) : '',
      result.failed > 0 ? t('collection.workspace.dropFailedCount', { count: result.failed }) : ''
    ].filter(Boolean);

    setDropSummary([
      importedParts.length
        ? t('collection.workspace.dropImportedSummary', { items: importedParts.join(t('collection.workspace.listSeparator')) })
        : t('collection.workspace.dropNoImportableFiles'),
      skippedParts.join(t('collection.workspace.clauseSeparator'))
    ].filter(Boolean).join(t('collection.workspace.clauseSeparator')));
  };

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setDropActive(true);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDropActive(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    const nextFiles = Array.from(event.dataTransfer.files);
    resetDropState();
    void importDroppedWorkspaceFiles(nextFiles);
  };

  const handlePinFileAsReference = (file: ResolvedRoomProjectFile) => {
    const title = nextPinnedReferenceTitle(file);
    onCreateWorkspaceReference({
      projectId: project.id,
      title,
      summary: t('collection.workspace.pinnedReferenceSummary', { path: file.path }),
      content: file.content
    });
  };

  const handleEditReference = async (doc: WorkspaceReferenceDoc) => {
    const title = window.prompt(t('collection.workspace.referenceTitlePrompt'), doc.title)?.trim();
    if (!title) return;
    const summary = window.prompt(t('collection.workspace.referenceSummaryPrompt'), doc.summary)?.trim() ?? doc.summary;
    let currentContent = '';
    try {
      currentContent = await readWorkspaceReferenceDocContent(doc);
    } catch {
      setDropSummary(t('collection.workspace.referenceBodyMissing'));
      return;
    }
    const content = window.prompt(t('collection.workspace.referenceBodyEditPrompt'), currentContent) ?? currentContent;
    onUpdateWorkspaceReference(doc.id, { title, summary, content });
  };

  const handleDeleteReference = (doc: WorkspaceReferenceDoc) => {
    if (!window.confirm(t('collection.workspace.deleteReferenceConfirm', { title: doc.title }))) return;
    onDeleteWorkspaceReference(doc.id);
  };

  const desktopLocalSection = desktopLocalAvailable ? (
    <RoomProjectDesktopPanel project={project}
      desktopLocalBusy={desktopLocalBusy}
      desktopLocalStatus={desktopLocalStatus}
      desktopLocalStatusTone={desktopLocalStatusTone}
      desktopCommand={desktopCommand}
      desktopCommandArgs={desktopCommandArgs}
      desktopCommandBusy={desktopCommandBusy}
      desktopCommandResult={desktopCommandResult}
      desktopCommandSessions={desktopCommandSessions}
      onDesktopCommandChange={onDesktopCommandChange}
      onDesktopCommandArgsChange={onDesktopCommandArgsChange}
      onRunDesktopProjectCommand={onRunDesktopProjectCommand}
      onStopDesktopProjectCommand={onStopDesktopProjectCommand}
      onInspectProjectChanges={onInspectProjectChanges}
      onSyncProjectFromDisk={onSyncProjectFromDisk}
      onSyncProjectToDisk={onSyncProjectToDisk}
      onOpenDesktopLocalSettings={onOpenDesktopLocalSettings}
    />
  ) : null;

  const settingsSheet = settingsOpen ? (
    <RoomProjectSettingsSheet
      fileCount={files.length}
      conversationCount={conversations.length}
      referenceCount={referenceDocs.length}
      entryFilePath={entryFile?.path}
      previewStateReadEnabled={previewStateReadEnabled}
      importingFiles={importingFiles}
      importingReferences={importingReferences}
      importAccept={importAccept}
      importLabel={importLabel}
      referenceImportLabel={referenceImportLabel}
      onClose={() => setSettingsOpen(false)}
      onTogglePreviewAccess={() => onSetProjectPreviewStateAccess(project.id, !previewStateReadEnabled)}
      onCreateProjectChat={onCreateProjectChat}
      handleCreateFile={handleCreateFile}
      handleCreateReference={handleCreateReference}
      handleImportFiles={handleImportFiles}
      handleImportReferences={handleImportReferences}
      onRunProject={() => onRunProject(project.id)}
    />
  ) : null;

  return createPortal(
    <div
      className={`room-project-fullscreen ${isWideLayout ? 'room-project-fullscreen--wide' : ''} ${dropActive ? 'room-project-fullscreen--drop-active' : ''}`}
      data-room-project-view={compactView}
      role="dialog"
      aria-modal="true"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="room-project-fullscreen-bar">
        <div className="room-project-fullscreen-copy">
          <button
            type="button"
            className="room-project-fullscreen-back"
            onClick={(event) => {
              runImpactAction(onClose, { element: event.currentTarget });
            }}
            aria-label={t('collection.workspace.backToCollection')}
          >
            <Icon name="chevron" size={15} />
          </button>
          <div className="room-project-fullscreen-title">
            {titleEditing ? (
              <input
                ref={titleInputRef}
                className="room-project-fullscreen-title-input"
                value={titleDraft}
                onChange={(event) => setTitleDraft(event.target.value)}
                onBlur={commitTitle}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    commitTitle();
                    return;
                  }
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    setTitleDraft(project.title);
                    setTitleEditing(false);
                  }
                }}
                aria-label={t('collection.workspace.editTitleAria')}
              />
            ) : (
              <button
                type="button"
                className="room-project-fullscreen-title-trigger"
                onClick={(event) => {
                  runImpactAction(() => setTitleEditing(true), { element: event.currentTarget });
                }}
              >
                {project.title}
              </button>
            )}
            <small>{projectMetaLabel}</small>
            <span className="room-project-computer-status" data-tone={computerStatus.tone}>
              <span className="room-project-computer-status-dot" aria-hidden="true" />
              <span>{computerStatus.label}</span>
            </span>
          </div>
        </div>
        <div className="room-project-fullscreen-actions">
          <button
            type="button"
            className="room-project-fullscreen-settings"
            aria-label={t('collection.workspace.settingsAria')}
            onClick={(event) => {
              runImpactAction(() => setSettingsOpen(true), { element: event.currentTarget });
            }}
          >
            <Icon name="settings" size={15} />
          </button>
        </div>
      </div>

      <div className="room-project-compact-tabs" role="tablist" aria-label={t('collection.workspace.viewTabsAria')}>
        {([
          ['conversations', t('collection.workspace.conversationsTab'), conversations.length],
          ['files', t('collection.workspace.filesTab'), files.length],
          ['references', t('collection.workspace.referencesTab'), referenceDocs.length]
        ] as const).map(([view, label, count]) => (
          <button
            key={view}
            type="button"
            className={`room-project-compact-tab ${compactView === view ? 'active' : ''}`}
            role="tab"
            aria-selected={compactView === view}
            onClick={(event) => {
              runImpactAction(() => setCompactView(view), { element: event.currentTarget });
            }}
          >
            <span>{label}</span>
            <small>{count}</small>
          </button>
        ))}
      </div>

      {dropSummary ? (
        <div className="room-project-drop-status" role="status">
          {dropSummary}
        </div>
      ) : null}

      <div className="room-project-fullscreen-body">
        {desktopLocalSection}

        <section className="room-project-fullscreen-section room-project-fullscreen-section--conversations">
          <div className="room-project-fullscreen-section-head">
            <span className="room-project-fullscreen-section-label">
              <Icon name="send" size={13} />
              <strong>{t('collection.workspace.conversationsSection')}</strong>
            </span>
            <span className="room-project-fullscreen-section-tools">
              <small className="room-project-section-count">{t('collection.workspace.conversationCount', { count: conversations.length })}</small>
              <button
                type="button"
                className="room-project-section-action"
                aria-label={t('collection.workspace.newConversationAria')}
                onClick={(event) => {
                  runImpactAction(onCreateProjectChat, { element: event.currentTarget });
                }}
              >
                <Icon name="plus" size={11} />
                <span>{t('collection.workspace.newConversation')}</span>
              </button>
            </span>
          </div>
          {conversations.length > 0 ? (
            <div className="room-project-conversation-list">
              {conversations.map((conversation) => (
                <RoomProjectConversationRow
                  key={conversation.id}
                  conversation={conversation}
                  personas={personas}
                  active={conversation.id === activeConversationId}
                  onOpen={() => onOpenProjectChat(conversation.id)}
                  onDelete={() => onDeleteProjectChat(conversation.id, displayConversationTitle(conversation))}
                />
              ))}
            </div>
          ) : (
            <div className="room-project-fullscreen-empty room-project-fullscreen-empty--compact">
              <span className="room-project-fullscreen-empty-icon" aria-hidden="true">
                <Icon name="send" size={14} />
              </span>
              <span className="room-project-fullscreen-empty-copy">
                <strong>{t('collection.workspace.emptyConversationsTitle')}</strong>
                <p>{t('collection.workspace.emptyConversationsDetail')}</p>
              </span>
            </div>
          )}
        </section>

        <section className="room-project-fullscreen-section room-project-fullscreen-section--files">
          <div className="room-project-fullscreen-section-head">
            <span className="room-project-fullscreen-section-label">
              <Icon name="code" size={13} />
              <strong>{t('collection.workspace.filesSection')}</strong>
            </span>
            <span className="room-project-fullscreen-section-tools">
              <small className="room-project-section-count">{t('collection.workspace.fileCount', { count: files.length })}</small>
              {files.length > 0 ? (
                <button
                  ref={createMenuTriggerRef}
                  type="button"
                  className="room-project-section-action"
                  aria-label={t('collection.workspace.fileCreateMenuAria')}
                  aria-expanded={createMenuOpen}
                  onClick={(event) => {
                    runImpactAction(toggleFileCreateMenu, { element: event.currentTarget });
                  }}
                >
                  <Icon name={createMenuOpen ? 'x' : 'plus'} size={11} />
                  <span>{createMenuOpen ? t('collection.workspace.collapse') : t('collection.workspace.addFiles')}</span>
                </button>
              ) : null}
            </span>
          </div>
          <CreateActionSheet
            open={createMenuOpen}
            ariaLabel={t('collection.workspace.fileCreateMenuAria')}
            className="room-project-create-action-sheet"
            onClose={() => setCreateMenuOpen(false)}
          >
            <div ref={createMenuRef} className="room-project-file-quick-menu" role="menu" aria-label={t('collection.workspace.fileCreateMenuAria')}>
              <button
                type="button"
                className="room-project-file-quick-menu-item"
                role="menuitem"
                onClick={(event) => {
                  runImpactAction(handleCreateFile, { element: event.currentTarget });
                }}
              >
                <span className="room-project-file-quick-menu-item-icon" aria-hidden="true">
                  <Icon name="filePlus" size={12} />
                </span>
                <span className="room-project-file-quick-menu-item-copy">
                  <strong>{t('collection.workspace.newFile')}</strong>
                  <small>{t('collection.workspace.newFileDetail')}</small>
                </span>
              </button>
              <FileImportControl
                className="room-project-file-quick-menu-item"
                role="menuitem"
                accept={importAccept}
                disabled={importingFiles}
                multiple
                onFiles={handleImportFiles}
              >
                <span className="room-project-file-quick-menu-item-icon" aria-hidden="true">
                  <Icon name="folder" size={12} />
                </span>
                <span className="room-project-file-quick-menu-item-copy">
                  <strong>{importLabel}</strong>
                  <small>{t('collection.workspace.importFilesDetail')}</small>
                </span>
              </FileImportControl>
            </div>
          </CreateActionSheet>
          {files.length > 0 ? (
            <>
              <RoomProjectFileTree files={files} onOpenFile={onOpenFile} />
              <div className="room-project-fullscreen-file-list">
                {files.map((file) => (
                  <div
                    key={file.fileId}
                    className={`room-project-file-row ${file.isEntry ? 'room-project-file-row--entry' : ''}`}
                  >
                    <button
                      type="button"
                      className="room-project-file-row-main"
                      onClick={(event) => {
                        runImpactAction(() => onOpenFile(file.fileId), { element: event.currentTarget });
                      }}
                    >
                      <span className="room-project-file-row-icon">
                        <Icon name={file.isEntry ? 'sparkle' : 'code'} size={12} />
                      </span>
                      <span className="room-project-file-row-copy">
                        <strong>{file.path}</strong>
                        <small>{describeFileMeta(file)}</small>
                      </span>
                    </button>
                    <div className="room-project-file-row-actions">
                      <button
                        type="button"
                        className="room-project-file-row-action"
                        aria-label={t('collection.workspace.pinFileAsReferenceAria', { path: file.path })}
                        title={t('collection.workspace.pinFileAsReferenceTitle', { path: file.path })}
                        onClick={(event) => {
                          runImpactAction(() => handlePinFileAsReference(file), { element: event.currentTarget });
                        }}
                      >
                        <Icon name="pin" size={12} />
                      </button>
                      <button
                        type="button"
                        className="room-project-file-row-action"
                        aria-label={t('collection.workspace.editFileAria', { path: file.path })}
                        title={t('collection.workspace.editFileTitle', { path: file.path })}
                        onClick={(event) => {
                          runImpactAction(() => onOpenFile(file.fileId), { element: event.currentTarget });
                        }}
                      >
                        <Icon name="edit" size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="room-project-fullscreen-empty">
              <span className="room-project-fullscreen-empty-icon" aria-hidden="true">
                <Icon name="folder" size={15} />
              </span>
              <strong>{t('collection.workspace.emptyFilesTitle')}</strong>
              <div className="room-project-fullscreen-empty-actions">
                <button
                  type="button"
                  className="room-project-fullscreen-inline-action"
                  onClick={(event) => {
                    runImpactAction(handleCreateFile, { element: event.currentTarget });
                  }}
                >
                  <Icon name="filePlus" size={12} />
                  <span>{t('collection.workspace.newFile')}</span>
                </button>
                <FileImportControl
                  className="room-project-fullscreen-inline-action"
                  accept={importAccept}
                  disabled={importingFiles}
                  multiple
                  onFiles={handleImportFiles}
                >
                  <Icon name="folder" size={12} />
                  <span>{importLabel}</span>
                </FileImportControl>
              </div>
            </div>
          )}
        </section>

        <section className="room-project-fullscreen-section room-project-fullscreen-section--references">
          <div className="room-project-fullscreen-section-head">
            <span className="room-project-fullscreen-section-label">
              <Icon name="fileText" size={13} />
              <strong>{t('collection.workspace.referencesSection')}</strong>
            </span>
            <span className="room-project-fullscreen-section-tools">
              <small className="room-project-section-count">{t('collection.workspace.referenceCount', { count: referenceDocs.length })}</small>
              <button
                ref={referenceMenuTriggerRef}
                type="button"
                className="room-project-section-action"
                aria-label={t('collection.workspace.referenceCreateMenuAria')}
                aria-expanded={referenceMenuOpen}
                onClick={(event) => {
                  runImpactAction(toggleReferenceCreateMenu, { element: event.currentTarget });
                }}
              >
                <Icon name={referenceMenuOpen ? 'x' : 'plus'} size={11} />
                <span>{referenceMenuOpen ? t('collection.workspace.collapse') : t('collection.workspace.addReferences')}</span>
              </button>
            </span>
          </div>
          <CreateActionSheet
            open={referenceMenuOpen}
            ariaLabel={t('collection.workspace.referenceCreateMenuAria')}
            className="room-project-create-action-sheet"
            onClose={() => setReferenceMenuOpen(false)}
          >
            <div ref={referenceMenuRef} className="room-project-file-quick-menu" role="menu" aria-label={t('collection.workspace.referenceCreateMenuAria')}>
              <button
                type="button"
                className="room-project-file-quick-menu-item"
                role="menuitem"
                onClick={(event) => {
                  runImpactAction(handleCreateReference, { element: event.currentTarget });
                }}
              >
                <span className="room-project-file-quick-menu-item-icon" aria-hidden="true">
                  <Icon name="filePlus" size={12} />
                </span>
                <span className="room-project-file-quick-menu-item-copy">
                  <strong>{t('collection.workspace.newReference')}</strong>
                  <small>{t('collection.workspace.newReferenceDetail')}</small>
                </span>
              </button>
              <FileImportControl
                className="room-project-file-quick-menu-item"
                role="menuitem"
                accept={MEMORY_REFERENCE_DOC_ACCEPT}
                disabled={importingReferences}
                multiple
                onFiles={handleImportReferences}
              >
                <span className="room-project-file-quick-menu-item-icon" aria-hidden="true">
                  <Icon name="folder" size={12} />
                </span>
                <span className="room-project-file-quick-menu-item-copy">
                  <strong>{referenceImportLabel}</strong>
                  <small>{t('collection.workspace.importReferencesDetail')}</small>
                </span>
              </FileImportControl>
            </div>
          </CreateActionSheet>
          {referenceDocs.length > 0 ? (
            <div className="room-project-fullscreen-file-list">
              {referenceDocs.map((doc) => (
                <div key={doc.id} className="room-project-file-row">
                  <button
                    type="button"
                    className="room-project-file-row-main"
                    onClick={(event) => {
                      runImpactAction(() => handleEditReference(doc), { element: event.currentTarget });
                    }}
                  >
                    <span className="room-project-file-row-icon">
                      <Icon name="feather" size={12} />
                    </span>
                    <span className="room-project-file-row-copy">
                      <strong>{doc.title}</strong>
                      <small>{summarizeReferenceDoc(doc)}</small>
                    </span>
                  </button>
                  <div className="room-project-file-row-actions">
                    <button
                      type="button"
                      className="room-project-file-row-action"
                      aria-label={t('collection.workspace.editReferenceAria', { title: doc.title })}
                      title={t('collection.workspace.editReferenceTitle', { title: doc.title })}
                      onClick={(event) => {
                        runImpactAction(() => handleEditReference(doc), { element: event.currentTarget });
                      }}
                    >
                      <Icon name="edit" size={12} />
                    </button>
                    <button
                      type="button"
                      className="room-project-file-row-action"
                      aria-label={t('collection.workspace.deleteReferenceAria', { title: doc.title })}
                      title={t('collection.workspace.deleteReferenceTitle', { title: doc.title })}
                      onClick={(event) => {
                        runImpactAction(() => handleDeleteReference(doc), { element: event.currentTarget });
                      }}
                    >
                      <Icon name="trash" size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="room-project-fullscreen-reference-empty">
              <span className="room-project-fullscreen-reference-mark" aria-hidden="true">
                <Icon name="feather" size={14} />
              </span>
              <span>
                <strong>{t('collection.workspace.emptyReferencesTitle')}</strong>
                <small>{t('collection.workspace.emptyReferencesDetail')}</small>
              </span>
            </div>
          )}
        </section>
      </div>
      <div className="room-project-run-floating-anchor">
        <button
          type="button"
          className="room-project-run-floating-fab"
          aria-label={t('collection.workspace.runWorkspaceAria')}
          title={t('collection.workspace.runWorkspaceTitle')}
          onClick={(event) => {
            runImpactAction(() => onRunProject(project.id), { element: event.currentTarget });
          }}
        >
          <Icon name="play" size={16} />
        </button>
      </div>
      {dropActive || dropBusy ? (
        <div className={`room-project-drop-overlay ${dropBusy ? 'busy' : ''}`} aria-hidden="true">
          <span className="room-project-drop-overlay-icon">
            <Icon name="folder" size={18} />
          </span>
          <strong>{dropBusy ? t('collection.workspace.dropImporting') : t('collection.workspace.dropReleaseToImport')}</strong>
          <small>{t('collection.workspace.dropHint')}</small>
        </div>
      ) : null}
      {settingsSheet}
    </div>,
    document.body
  );
}
