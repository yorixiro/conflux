import type { MouseEvent } from 'react';
import { useI18n } from '../../../i18n';
import { MEMORY_REFERENCE_DOC_ACCEPT } from '../../../engines/memoryReferenceDocImport';
import { Icon } from '../../Icon';
import { runImpactAction } from '../../haptics';
import { FileImportControl } from './RoomProjectFileImportControl';

type RoomProjectSettingsSheetProps = {
  fileCount: number;
  conversationCount: number;
  referenceCount: number;
  entryFilePath?: string;
  previewStateReadEnabled: boolean;
  importingFiles: boolean;
  importingReferences: boolean;
  importAccept: string;
  importLabel: string;
  referenceImportLabel: string;
  onClose: () => void;
  onTogglePreviewAccess: () => void;
  onCreateProjectChat: () => void;
  handleCreateFile: () => void;
  handleCreateReference: () => void;
  handleImportFiles: (files: File[]) => void | Promise<void>;
  handleImportReferences: (files: File[]) => void | Promise<void>;
  onRunProject: () => void;
};

export function RoomProjectSettingsSheet({
  fileCount, conversationCount, referenceCount, entryFilePath,
  previewStateReadEnabled, importingFiles, importingReferences,
  importAccept, importLabel, referenceImportLabel,
  onClose, onTogglePreviewAccess, onCreateProjectChat,
  handleCreateFile, handleCreateReference, handleImportFiles, handleImportReferences, onRunProject
}: RoomProjectSettingsSheetProps) {
  const { t } = useI18n();
  const previewStateAccessLabel = previewStateReadEnabled
    ? t('collection.workspace.previewAccessEnabledBadge')
    : t('collection.workspace.previewAccessDisabledBadge');
  const closeAndRun = (action: () => void) => (event: MouseEvent<HTMLButtonElement>) => {
    runImpactAction(() => { onClose(); action(); }, { element: event.currentTarget });
  };
  const previewStateAccessControl = (
    <button
      type="button"
      className={`room-project-preview-access-card ${previewStateReadEnabled ? 'enabled' : ''}`}
      role="switch"
      aria-checked={previewStateReadEnabled}
      onClick={(event) => {
        runImpactAction(() => {
          onTogglePreviewAccess();
        }, { element: event.currentTarget });
      }}
    >
      <span className="room-project-preview-access-icon" aria-hidden="true">
        <Icon name="eye" size={14} />
      </span>
      <span className="room-project-preview-access-copy">
        <strong>
          {previewStateReadEnabled
            ? t('collection.workspace.previewAccessEnabledTitle')
            : t('collection.workspace.previewAccessDisabledTitle')}
        </strong>
        <small>
          {previewStateReadEnabled
            ? t('collection.workspace.previewAccessEnabledDetail')
            : t('collection.workspace.previewAccessDisabledDetail')}
        </small>
      </span>
      <span className={`room-project-preview-access-switch ${previewStateReadEnabled ? 'enabled' : ''}`} aria-hidden="true">
        <span />
      </span>
    </button>
  );

  return (
    <div
      className="room-project-settings-backdrop"
      onClick={() => onClose()}
    >
      <section
        className="room-project-settings-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t('collection.workspace.settingsTitle')}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="room-project-settings-head">
          <span>
            <small>{t('collection.workspace.settingsEyebrow')}</small>
            <strong>{t('collection.workspace.settingsTitle')}</strong>
          </span>
          <button
            type="button"
            className="room-project-settings-close"
            aria-label={t('collection.workspace.settingsClose')}
            onClick={(event) => {
              runImpactAction(() => onClose(), { element: event.currentTarget });
            }}
          >
            <Icon name="x" size={13} />
          </button>
        </header>
        <div className="room-project-settings-body">
          <section className="room-project-settings-panel">
            <div className="room-project-settings-panel-head">
              <Icon name="folder" size={13} />
              <strong>{t('collection.workspace.settingsOverview')}</strong>
            </div>
              <div className="room-project-settings-outline-row">
                <span>{t('collection.workspace.settingsFiles')}</span>
                <strong>{t('collection.workspace.fileCount', { count: fileCount })}</strong>
              </div>
              <div className="room-project-settings-outline-row">
                <span>{t('collection.workspace.settingsConversations')}</span>
                <strong>{t('collection.workspace.conversationCount', { count: conversationCount })}</strong>
              </div>
              <div className="room-project-settings-outline-row">
                <span>{t('collection.workspace.settingsReferences')}</span>
                <strong>{t('collection.workspace.referenceCount', { count: referenceCount })}</strong>
              </div>
              <div className="room-project-settings-outline-row">
                <span>{t('collection.workspace.settingsEntryFile')}</span>
                <strong>{entryFilePath ?? t('collection.workspace.settingsEntryMissing')}</strong>
              </div>
              <div className="room-project-settings-outline-row">
                <span>{t('collection.workspace.previewAccessSection')}</span>
                <strong>{previewStateAccessLabel}</strong>
              </div>
          </section>

          <section className="room-project-settings-panel room-project-settings-panel--preview">
            <div className="room-project-settings-panel-head">
              <Icon name="eye" size={13} />
              <strong>{t('collection.workspace.previewAccessSection')}</strong>
              <span className={`room-project-preview-access-state ${previewStateReadEnabled ? 'enabled' : ''}`}>
                {previewStateAccessLabel}
              </span>
            </div>
            {previewStateAccessControl}
          </section>

          <section className="room-project-settings-panel">
            <div className="room-project-settings-panel-head">
              <Icon name="zap" size={13} />
              <strong>{t('collection.workspace.settingsActions')}</strong>
            </div>
            <div className="room-project-settings-actions">
              <button
                type="button"
                className="room-project-settings-action"
                onClick={closeAndRun(onCreateProjectChat)}
              >
                <Icon name="send" size={13} />
                <span>{t('collection.workspace.newConversation')}</span>
              </button>
              <button
                type="button"
                className="room-project-settings-action"
                onClick={closeAndRun(handleCreateFile)}
              >
                <Icon name="filePlus" size={13} />
                <span>{t('collection.workspace.newFile')}</span>
              </button>
              <FileImportControl
                className="room-project-settings-action"
                accept={importAccept}
                disabled={importingFiles}
                multiple
                onFiles={handleImportFiles}
              >
                <Icon name="folder" size={13} />
                <span>{importLabel}</span>
              </FileImportControl>
              <button
                type="button"
                className="room-project-settings-action"
                onClick={closeAndRun(handleCreateReference)}
              >
                <Icon name="fileText" size={13} />
                <span>{t('collection.workspace.newReference')}</span>
              </button>
              <FileImportControl
                className="room-project-settings-action"
                accept={MEMORY_REFERENCE_DOC_ACCEPT}
                disabled={importingReferences}
                multiple
                onFiles={handleImportReferences}
              >
                <Icon name="folder" size={13} />
                <span>{referenceImportLabel}</span>
              </FileImportControl>
              <button
                type="button"
                className="room-project-settings-action room-project-settings-action--run"
                onClick={closeAndRun(onRunProject)}
              >
                <Icon name="play" size={13} />
                <span>{t('collection.workspace.runWorkspaceTitle')}</span>
              </button>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}
