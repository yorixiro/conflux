import { useEffect, useRef, useState, type DragEvent } from 'react';
import { inferCodeLanguage, normalizeCodeLanguage } from '../../engines/codeCardEngine';
import { importMemoryReferenceDocFromFile } from '../../engines/memoryReferenceDocImport';
import { readWorkspaceReferenceDocContent } from '../../stores/workspaceReferenceDocContentPersistence';
import { classifyWorkspaceImportFile } from '../../engines/workspaceImportClassification';
import { useI18n } from '../../i18n';
import type { ResolvedRoomProjectFile } from '../../engines/roomProjects';
import type { RoomProject, WorkspaceReferenceDoc } from '../../types/domain';

export type RoomProjectCompactView = 'conversations' | 'files' | 'references' | 'desktop';
export type RoomProjectContentProps = {
  project: RoomProject;
  files: ResolvedRoomProjectFile[];
  referenceDocs: WorkspaceReferenceDoc[];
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
};

export function useRoomProjectContentActions({
  project,
  files,
  referenceDocs,
  onCreateProjectFile,
  onCreateWorkspaceReference,
  onImportWorkspaceReference,
  onUpdateWorkspaceReference,
  onDeleteWorkspaceReference,
  setCompactView
}: RoomProjectContentProps & { setCompactView: (view: RoomProjectCompactView) => void }) {
  const { t } = useI18n();
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [referenceMenuOpen, setReferenceMenuOpen] = useState(false);
  const [importingFiles, setImportingFiles] = useState(false);
  const [importingReferences, setImportingReferences] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [dropBusy, setDropBusy] = useState(false);
  const [dropSummary, setDropSummary] = useState<string | null>(null);
  const createMenuRef = useRef<HTMLDivElement | null>(null);
  const referenceMenuRef = useRef<HTMLDivElement | null>(null);
  const createMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const referenceMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const dragDepthRef = useRef(0);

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

  const importAccept = '.html,.htm,.css,.js,.ts,.tsx,.jsx,.json,.md,.txt,text/*';
  const importLabel = importingFiles ? t('collection.workspace.importingFiles') : t('collection.workspace.importFiles');
  const referenceImportLabel = importingReferences ? t('collection.workspace.importingReferences') : t('collection.workspace.importReferences');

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

  return {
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
  };
}
