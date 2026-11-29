import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { DesktopAppSidebar, type DesktopAppSidebarProps } from './DesktopAppSidebar';

/** The mobile drawer uses the same sidebar; native dialog handles focus, Escape and background inertness. */
export function ConfluxSidebarDialog({ open, onClose, initialTab = 'library', sidebarProps }: {
  open: boolean;
  onClose: () => void;
  initialTab?: 'profile' | 'library';
  sidebarProps: Omit<DesktopAppSidebarProps, 'collapsed' | 'onToggleCollapsed'>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const personaId = sidebarProps.chatCollaborator?.id;
  const summaries = sidebarProps.contactSummaries ?? sidebarProps.conversations;
  const conversations = useMemo(
    () => personaId ? summaries.filter(item => item.collaboratorId === personaId) : sidebarProps.conversations,
    [personaId, summaries, sidebarProps.conversations]
  );
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  const closeAfter = (action: () => void) => { action(); onClose(); };
  if (typeof document === 'undefined') return null;
  // Keep global chrome outside #chat and the inherited conversation palette.
  return createPortal(
    <dialog ref={ref} className="conflux-sidebar-dialog" aria-label="聊天侧栏"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      {open ? <DesktopAppSidebar {...sidebarProps} key={initialTab} initialTab={initialTab} presentation="sidebar" collapsed={false} onToggleCollapsed={onClose} onCloseDrawer={onClose}
        conversations={conversations}
        onOpenHome={sidebarProps.onOpenHome ? () => closeAfter(sidebarProps.onOpenHome!) : undefined}
        onOpenConversation={(id, messageId) => closeAfter(() => sidebarProps.onOpenConversation(id, messageId))}
        onCreateConversation={() => closeAfter(() => {
          const id = sidebarProps.chatCollaborator?.id;
          if (id && sidebarProps.onCreateConversationForCollaborator) sidebarProps.onCreateConversationForCollaborator(id);
          else sidebarProps.onCreateConversation();
        })}
        onSelectShelf={shelf => closeAfter(() => sidebarProps.onSelectShelf(shelf))}
        onCreateCustomCollaborator={() => closeAfter(sidebarProps.onCreateCustomCollaborator)}
        onCreateCollaboratorFromBuilder={() => closeAfter(sidebarProps.onCreateCollaboratorFromBuilder)}
        onEditCollaborator={id => closeAfter(() => sidebarProps.onEditCollaborator(id))}
        onSelectCollaborator={id => { sidebarProps.onSelectCollaborator(id); if (id) onClose(); }}
        onOpenApi={sidebarProps.onOpenApi ? () => { ref.current?.close(); closeAfter(sidebarProps.onOpenApi!); } : undefined}
        onOpenSettings={() => closeAfter(sidebarProps.onOpenSettings)} /> : null}
    </dialog>,
    document.body
  );
}
