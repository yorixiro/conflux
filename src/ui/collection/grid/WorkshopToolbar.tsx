import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../Icon';
import { useI18n } from '../../../i18n';

type ToolbarAction = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
};

type WorkshopToolbarProps = {
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  placeholder: string;
  searchLabel?: string;
  primaryAction: ToolbarAction;
  actions: ToolbarAction[];
};

export function WorkshopToolbar({ searchTerm, onSearchTermChange, placeholder, searchLabel = placeholder, primaryAction, actions }: WorkshopToolbarProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const keyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', keyDown);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', keyDown);
    };
  }, [open]);
  return (
    <div className="workshop-library-toolbar">
      <label className="workshop-library-search">
        <Icon name="search" size={16} />
        <input type="search" value={searchTerm}
          onChange={(event) => onSearchTermChange(event.target.value)}
          aria-label={searchLabel} placeholder={placeholder} />
      </label>
      <button className="workshop-toolbar-icon" type="button" disabled={primaryAction.disabled}
        aria-label={primaryAction.label} title={primaryAction.title ?? primaryAction.label}
        onClick={primaryAction.onClick}><Icon name="plus" size={20} /></button>
      <div className="workshop-toolbar-more" ref={menuRef} onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}>
        <button className="workshop-toolbar-icon" type="button" ref={triggerRef}
          aria-label={t('collection.world.moreActions')} title={t('collection.world.moreActions')}
          aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="more" size={20} /></button>
        {open && <div className="workshop-toolbar-menu">
          {actions.map((action) => <button type="button" key={action.label} disabled={action.disabled}
            title={action.title} onClick={() => {
              setOpen(false);
              triggerRef.current?.focus();
              action.onClick();
            }}>{action.label}</button>)}
        </div>}
      </div>
    </div>
  );
}
