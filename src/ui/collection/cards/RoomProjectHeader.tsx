import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../../i18n';
import type { RoomProject } from '../../../types/domain';
import type { RoomProjectCompactView } from '../../../app/collection/useRoomProjectContentActions';
import type { useRoomProjectComputerStatus } from './RoomProjectDesktopPanel';
import { Icon } from '../../Icon';
import { runImpactAction } from '../../haptics';

type RoomProjectHeaderProps = {
  project: RoomProject;
  fileCount: number;
  conversationCount: number;
  referenceCount: number;
  computerStatus: ReturnType<typeof useRoomProjectComputerStatus>['computerStatus'];
  compactView: RoomProjectCompactView;
  onSelectView: (view: RoomProjectCompactView) => void;
  onClose: () => void;
  onOpenSettings: () => void;
  onRenameProject: (projectId: string, title: string) => boolean;
};

export function RoomProjectHeader({
  project, fileCount, conversationCount, referenceCount, computerStatus,
  compactView, onSelectView, onClose, onOpenSettings, onRenameProject
}: RoomProjectHeaderProps) {
  const { t } = useI18n();
  const [titleDraft, setTitleDraft] = useState(project.title);
  const [titleEditing, setTitleEditing] = useState(false);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTitleDraft(project.title);
    setTitleEditing(false);
  }, [project.id, project.title]);

  useEffect(() => {
    if (!titleEditing) return;
    titleInputRef.current?.focus();
    titleInputRef.current?.select();
  }, [titleEditing]);

  const projectMetaLabel = t('collection.workspace.metaLabel', {
    files: fileCount,
    conversations: conversationCount,
    references: referenceCount
  });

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

  return (
    <>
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
              runImpactAction(() => onOpenSettings(), { element: event.currentTarget });
            }}
          >
            <Icon name="settings" size={15} />
          </button>
        </div>
      </div>

      <div className="room-project-compact-tabs" role="tablist" aria-label={t('collection.workspace.viewTabsAria')}>
        {([
          ['conversations', t('collection.workspace.conversationsTab'), conversationCount],
          ['files', t('collection.workspace.filesTab'), fileCount],
          ['references', t('collection.workspace.referencesTab'), referenceCount]
        ] as const).map(([view, label, count]) => (
          <button
            key={view}
            type="button"
            className={`room-project-compact-tab ${compactView === view ? 'active' : ''}`}
            role="tab"
            aria-selected={compactView === view}
            onClick={(event) => {
              runImpactAction(() => onSelectView(view), { element: event.currentTarget });
            }}
          >
            <span>{label}</span>
            <small>{count}</small>
          </button>
        ))}
      </div>
    </>
  );
}
