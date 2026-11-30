import { useI18n } from '../../../i18n';
import { Icon } from '../../Icon';
import { runImpactAction } from '../../haptics';

type RoomProjectSettingsSheetProps = {
  entryFilePath?: string;
  previewStateReadEnabled: boolean;
  onClose: () => void;
  onTogglePreviewAccess: () => void;
};

export function RoomProjectSettingsSheet({
  entryFilePath, previewStateReadEnabled, onClose, onTogglePreviewAccess
}: RoomProjectSettingsSheetProps) {
  const { t } = useI18n();
  const previewStateAccessLabel = previewStateReadEnabled
    ? t('collection.workspace.previewAccessEnabledBadge')
    : t('collection.workspace.previewAccessDisabledBadge');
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
                <span>{t('collection.workspace.settingsEntryFile')}</span>
                <strong>{entryFilePath ?? t('collection.workspace.settingsEntryMissing')}</strong>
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

        </div>
      </section>
    </div>
  );
}
