import { useI18n } from '../../../i18n';
import { useRuntimeStore } from '../../../stores/runtimeStore';
import { getDesktopLocalHostBridge, type DesktopLocalCommandResult, type DesktopLocalCommandSession } from '../../../desktop/localHost';
import type { RoomProject } from '../../../types/domain';
import { Icon } from '../../Icon';
import { runImpactAction } from '../../haptics';

export type RoomProjectDesktopProps = {
  desktopLocalBusy: boolean;
  desktopLocalStatus: string | null;
  desktopLocalStatusTone: 'neutral' | 'warning';
  desktopCommand: string;
  desktopCommandArgs: string;
  desktopCommandBusy: boolean;
  desktopCommandResult: { projectId: string; result: DesktopLocalCommandResult | null; error: string | null } | null;
  desktopCommandSessions: Array<DesktopLocalCommandSession & { projectId?: string }>;
  onDesktopCommandChange: (value: string) => void;
  onDesktopCommandArgsChange: (value: string) => void;
  onRunDesktopProjectCommand: (projectId: string) => void;
  onStopDesktopProjectCommand: (sessionId: string) => void;
  onInspectProjectChanges: (projectId: string) => void;
  onSyncProjectFromDisk: (projectId: string) => void;
  onSyncProjectToDisk: (projectId: string) => void;
  onOpenDesktopLocalSettings: () => void;
};

type ComputerWorkspaceStatusTone = 'online' | 'waiting' | 'offline' | 'error';
const COMPANION_WORKSPACE_STATUS_ONLINE_WINDOW_MS = 30 * 1000;

function formatComputerStatusAge(timestamp: number | null, language: string, fallback: string) {
  if (!timestamp) return fallback;
  const elapsedMs = Date.now() - timestamp;
  const absMs = Math.abs(elapsedMs);
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 365 * 24 * 60 * 60 * 1000],
    ['month', 60 * 24 * 60 * 60 * 1000],
    ['day', 24 * 60 * 60 * 1000],
    ['hour', 60 * 60 * 1000],
    ['minute', 60 * 1000]
  ];
  const formatter = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  for (const [unit, unitMs] of units) {
    if (absMs >= unitMs) {
      const divisor = unit === 'month' ? 30 * 24 * 60 * 60 * 1000 : unitMs;
      return formatter.format(Math.round(-elapsedMs / divisor), unit);
    }
  }
  return fallback;
}

export function useRoomProjectComputerStatus(project: RoomProject) {
  const { t, language } = useI18n();
  const desktopLocalAvailable = Boolean(getDesktopLocalHostBridge());
  const companionConnections = useRuntimeStore((state) => state.companionConnections);
  const desktopBinding = project.desktopBinding;
  const latestCompanionConnection = [...companionConnections]
    .sort((a, b) => (b.lastSnapshotAt ?? b.createdAt) - (a.lastSnapshotAt ?? a.createdAt))[0] ?? null;
  const latestCompanionSnapshotAgeMs = latestCompanionConnection?.lastSnapshotAt
    ? Date.now() - latestCompanionConnection.lastSnapshotAt
    : null;
  const latestCompanionLooksOnline = latestCompanionSnapshotAgeMs !== null
    && latestCompanionSnapshotAgeMs >= 0
    && latestCompanionSnapshotAgeMs <= COMPANION_WORKSPACE_STATUS_ONLINE_WINDOW_MS;
  const companionSeenLabelKey = latestCompanionLooksOnline
    ? 'settings.desktopLocal.workspaceStatusCompanionOnline'
    : 'settings.desktopLocal.workspaceStatusCompanionSeen';
  const computerStatus: { tone: ComputerWorkspaceStatusTone; label: string } = desktopLocalAvailable
    ? {
        tone: 'online',
        label: desktopBinding
          ? t('settings.desktopLocal.workspaceStatusMacBound')
          : t('settings.desktopLocal.workspaceStatusMacOnline')
      }
    : latestCompanionConnection
      ? latestCompanionConnection.lastError
        ? {
            tone: 'error',
            label: t('settings.desktopLocal.workspaceStatusCompanionError')
          }
        : {
            tone: latestCompanionLooksOnline
              ? 'online'
              : latestCompanionConnection.lastSnapshotAt ? 'offline' : 'waiting',
            label: latestCompanionConnection.lastSnapshotAt
              ? t(companionSeenLabelKey, {
                  time: formatComputerStatusAge(
                    latestCompanionConnection.lastSnapshotAt,
                    language,
                    t('settings.desktopLocal.workspaceStatusJustNow')
                  )
                })
              : t('settings.desktopLocal.workspaceStatusCompanionWaiting')
          }
      : {
          tone: 'offline',
          label: t('settings.desktopLocal.workspaceStatusNoComputer')
        };
  return { desktopLocalAvailable, computerStatus };
}

export function RoomProjectDesktopPanel({
  project,
  desktopLocalBusy,
  desktopLocalStatus,
  desktopLocalStatusTone,
  desktopCommand,
  desktopCommandArgs,
  desktopCommandBusy,
  desktopCommandResult,
  desktopCommandSessions,
  onDesktopCommandChange,
  onDesktopCommandArgsChange,
  onRunDesktopProjectCommand,
  onStopDesktopProjectCommand,
  onInspectProjectChanges,
  onSyncProjectFromDisk,
  onSyncProjectToDisk,
  onOpenDesktopLocalSettings,
}: RoomProjectDesktopProps & { project: RoomProject }) {
  const { t, language } = useI18n();
  const desktopBinding = project.desktopBinding;
  const desktopSyncedLabel = desktopBinding
    ? new Intl.DateTimeFormat(language, {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(desktopBinding.syncedAt))
    : null;

  const commandResult = desktopCommandResult?.result ?? null;
  const sortedCommandSessions = [...desktopCommandSessions].sort((a, b) => b.startedAt - a.startedAt);
  const activeCommandSession =
    sortedCommandSessions.find((session) => session.status === 'running')
    ?? sortedCommandSessions[0]
    ?? null;
  const formatCommandSessionStatus = (session: DesktopLocalCommandSession) => {
    if (session.status === 'running') return t('settings.desktopLocal.commandStatusRunning', { duration: session.durationMs });
    if (session.status === 'failed') return t('settings.desktopLocal.commandStatusFailed', { duration: session.durationMs });
    return t('settings.desktopLocal.commandStatusExit', {
      code: session.exitCode ?? session.signal ?? 0,
      duration: session.durationMs
    });
  };
  const commandOutput = activeCommandSession
    ? [
      `$ ${activeCommandSession.command} ${activeCommandSession.args.join(' ')}`.trim(),
      formatCommandSessionStatus(activeCommandSession),
      activeCommandSession.stdout,
      activeCommandSession.stderr
    ].filter(Boolean).join('\n')
    : commandResult
    ? [
      `$ ${commandResult.command} ${commandResult.args.join(' ')}`.trim(),
      t('settings.desktopLocal.commandStatusExit', {
        code: commandResult.exitCode ?? commandResult.signal ?? 0,
        duration: commandResult.durationMs
      }),
      commandResult.stdout,
      commandResult.stderr
    ].filter(Boolean).join('\n')
    : desktopCommandResult?.error ?? null;
  return (
    <section className="room-project-fullscreen-section room-project-fullscreen-section--desktop-local">
      <div className="room-project-fullscreen-section-head">
        <span className="room-project-fullscreen-section-label">
          <Icon name="compass" size={13} />
          <strong>{t('settings.desktopLocal.projectSectionTitle')}</strong>
        </span>
        <span className="room-project-fullscreen-section-tools">
          <button
            type="button"
            className="room-project-section-action"
            onClick={(event) => {
              runImpactAction(onOpenDesktopLocalSettings, { element: event.currentTarget });
            }}
          >
            <Icon name="settings" size={11} />
            <span>{desktopBinding ? t('settings.desktopLocal.manage') : t('settings.desktopLocal.connect')}</span>
          </button>
        </span>
      </div>
      <div className={`room-project-desktop-local-card ${desktopBinding ? 'bound' : 'unbound'}`}>
        <button
          type="button"
          className="room-project-desktop-local-main"
          onClick={(event) => {
            runImpactAction(onOpenDesktopLocalSettings, { element: event.currentTarget });
          }}
        >
          <span className="room-project-desktop-local-icon" aria-hidden="true">
            <Icon name={desktopBinding ? 'check' : 'folder'} size={14} />
          </span>
          <span className="room-project-desktop-local-copy">
            <strong>{desktopBinding ? desktopBinding.rootLabel : t('settings.desktopLocal.notConnected')}</strong>
            <small>
              {desktopBinding
                ? t('settings.desktopLocal.projectBoundDetail', {
                  entry: desktopBinding.entryFilePath,
                  time: desktopSyncedLabel ?? ''
                })
                : t('settings.desktopLocal.notConnectedDetail')}
            </small>
          </span>
        </button>
        {desktopBinding ? (
          <div className="room-project-desktop-local-actions">
            <button
              type="button"
              className="room-project-desktop-local-action"
              disabled={desktopLocalBusy}
              onClick={(event) => {
                runImpactAction(() => onInspectProjectChanges(project.id), { element: event.currentTarget });
              }}
            >
              <Icon name="eye" size={11} />
              <span>{t('settings.desktopLocal.inspect')}</span>
            </button>
            <button
              type="button"
              className="room-project-desktop-local-action"
              disabled={desktopLocalBusy}
              onClick={(event) => {
                runImpactAction(() => onSyncProjectFromDisk(project.id), { element: event.currentTarget });
              }}
            >
              <Icon name="refresh" size={11} />
              <span>{t('settings.desktopLocal.readFromMac')}</span>
            </button>
            <button
              type="button"
              className="room-project-desktop-local-action"
              disabled={desktopLocalBusy}
              onClick={(event) => {
                runImpactAction(() => onSyncProjectToDisk(project.id), { element: event.currentTarget });
              }}
            >
              <Icon name="download" size={11} />
              <span>{t('settings.desktopLocal.writeBack')}</span>
            </button>
          </div>
        ) : null}
        {desktopLocalStatus ? (
          <small className={`room-project-desktop-local-status ${desktopLocalStatusTone === 'warning' ? 'warning' : ''}`.trim()}>
            {desktopLocalStatus}
          </small>
        ) : null}
      </div>
      {desktopBinding ? (
        <form
          className="room-project-desktop-command-card"
          onSubmit={(event) => {
            event.preventDefault();
            runImpactAction(() => onRunDesktopProjectCommand(project.id), { element: event.currentTarget });
          }}
        >
          <div className="room-project-desktop-command-head">
            <span>
              <Icon name="zap" size={12} />
              <strong>{t('settings.desktopLocal.terminal')}</strong>
            </span>
            {activeCommandSession?.status === 'running' ? (
              <button
                type="button"
                className="room-project-desktop-command-run room-project-desktop-command-run--stop"
                onClick={(event) => {
                  runImpactAction(() => onStopDesktopProjectCommand(activeCommandSession.id), { element: event.currentTarget });
                }}
              >
                <Icon name="x" size={10} />
                <span>{t('settings.desktopLocal.stop')}</span>
              </button>
            ) : (
              <button
                type="submit"
                className="room-project-desktop-command-run"
                disabled={desktopCommandBusy || !desktopCommand.trim()}
              >
                <Icon name="play" size={10} />
                <span>{desktopCommandBusy ? t('settings.desktopLocal.starting') : t('settings.desktopLocal.run')}</span>
              </button>
            )}
          </div>
          <div className="room-project-desktop-command-inputs">
            <input
              value={desktopCommand}
              onChange={(event) => onDesktopCommandChange(event.target.value)}
              placeholder="npm"
              aria-label={t('settings.desktopLocal.commandAria')}
            />
            <input
              value={desktopCommandArgs}
              onChange={(event) => onDesktopCommandArgsChange(event.target.value)}
              placeholder="test"
              aria-label={t('settings.desktopLocal.argsAria')}
            />
          </div>
          {commandOutput ? (
            <pre className={`room-project-desktop-command-output ${desktopCommandResult?.error || activeCommandSession?.status === 'failed' ? 'error' : ''}`.trim()}>
              {commandOutput}
            </pre>
          ) : null}
        </form>
      ) : null}
    </section>
  );
}
