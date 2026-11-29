import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { MEMORY_REFERENCE_DOC_ACCEPT } from '../../../engines/memoryReferenceDocImport';
import { useRoomProjectContentActions, type RoomProjectCompactView, type RoomProjectContentProps } from '../../../app/collection/useRoomProjectContentActions';
import { useI18n } from '../../../i18n';
import { CreateActionSheet } from '../../create/CreateActionSheet';
import { Icon } from '../../Icon';
import { isWideLayoutSurface } from '../../../app/shell/appLayoutSurface';
import { useAppLayoutSurface } from '../../app-shell/useAppLayoutSurface';

import { runImpactAction } from '../../haptics';
import { RoomProjectFileTree } from './RoomProjectFileTree';
import type { ResolvedRoomProjectFile } from '../../../engines/roomProjects';
import type { Conversation, Persona, WorkspaceReferenceDoc } from '../../../types/domain';

import { RoomProjectConversationPanel } from './RoomProjectConversationPanel';
import { RoomProjectHeader } from './RoomProjectHeader';
import { FileImportControl } from './RoomProjectFileImportControl';
import { RoomProjectSettingsSheet } from './RoomProjectSettingsSheet';
import { RoomProjectDesktopPanel, useRoomProjectComputerStatus, type RoomProjectDesktopProps } from './RoomProjectDesktopPanel';

type RoomProjectFullscreenProps = RoomProjectDesktopProps & RoomProjectContentProps & {

  conversations: Conversation[];
  personas: Persona[];
  activeConversationId: string | null;
  onClose: () => void;
  onOpenFile: (fileId: string) => void;

  onCreateProjectChat: () => void;
  onOpenProjectChat: (conversationId: string) => void;
  onDeleteProjectChat: (conversationId: string, title: string) => void;
  onRenameProject: (projectId: string, title: string) => boolean;
  onSetProjectPreviewStateAccess: (projectId: string, assistantReadEnabled: boolean) => boolean;
  onRunProject: (projectId: string) => void;
};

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

  const [settingsOpen, setSettingsOpen] = useState(false);

  const [compactView, setCompactView] = useState<RoomProjectCompactView>('files');
  const {
    createMenuOpen,
    setCreateMenuOpen,
    referenceMenuOpen,
    setReferenceMenuOpen,
    importingFiles,
    importingReferences,
    dropActive,
    dropBusy,
    dropSummary,
    createMenuRef,
    referenceMenuRef,
    createMenuTriggerRef,
    referenceMenuTriggerRef,
    importAccept,
    importLabel,
    referenceImportLabel,
    handleCreateFile,
    handleCreateReference,
    toggleFileCreateMenu,
    toggleReferenceCreateMenu,
    handleImportFiles,
    handleImportReferences,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handlePinFileAsReference,
    handleEditReference,
    handleDeleteReference,
  } = useRoomProjectContentActions({
    project, files, referenceDocs, onCreateProjectFile, onCreateWorkspaceReference, onImportWorkspaceReference, onUpdateWorkspaceReference, onDeleteWorkspaceReference, setCompactView
  });

  useEffect(() => {
    setSettingsOpen(false);
  }, [project.id, project.title]);

  useEffect(() => {
    if (!settingsOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [settingsOpen]);

  if (typeof document === 'undefined') return null;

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
      <RoomProjectHeader
        project={project}
        fileCount={files.length}
        conversationCount={conversations.length}
        referenceCount={referenceDocs.length}
        computerStatus={computerStatus}
        compactView={compactView}
        onSelectView={setCompactView}
        onClose={onClose}
        onOpenSettings={() => setSettingsOpen(true)}
        onRenameProject={onRenameProject}
      />

      {dropSummary ? (
        <div className="room-project-drop-status" role="status">
          {dropSummary}
        </div>
      ) : null}

      <div className="room-project-fullscreen-body">
        {desktopLocalSection}

        <RoomProjectConversationPanel
          conversations={conversations}
          personas={personas}
          activeConversationId={activeConversationId}
          onCreateProjectChat={onCreateProjectChat}
          onOpenProjectChat={onOpenProjectChat}
          onDeleteProjectChat={onDeleteProjectChat}
        />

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
