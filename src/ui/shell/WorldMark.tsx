import type { World } from '../../types/domain';

type WorldMarkProps = {
  world: World;
  spinning?: boolean;
  className?: string;
};

export function WorldMark({ world, spinning = false, className = '' }: WorldMarkProps) {
  const classes = ['world-mark', spinning ? 'spinning' : '', className].filter(Boolean).join(' ');
  return (
    <span className={classes} aria-hidden="true">
      <span className={`world-mark-rotor world-mark-rotor-${world}`}>
        <svg className="world-mark-svg" viewBox="0 0 24 24">
          <path d="M12 4L13.8 10.2L20 12L13.8 13.8L12 20L10.2 13.8L4 12L10.2 10.2L12 4Z" fill="currentColor" />
        </svg>
      </span>
    </span>
  );
}
