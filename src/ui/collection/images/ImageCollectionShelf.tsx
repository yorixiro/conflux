import { type ChangeEvent, type DragEvent, useRef, useState } from 'react';
import { useImageCollectionShelfController } from '../../../app/collection/useImageCollectionShelfController';
import { WorkshopToolbar } from '../grid/WorkshopToolbar';
import { CollectionEmptyStateWhisper } from '../grid/CollectionEmptyStateWhisper';
import { canUseNativePhotoLibraryPicker, pickNativePhotoLibraryFiles } from '../../../native/imagePickerFiles';
import { ImageCollectionFilters } from './ImageCollectionFilters';
import { ImageAssetGrid } from './ImageAssetGrid';
import { ImageAssetPreview } from './ImageAssetPreview';
import {
  resolveImageAssetDisplayTitle,
  shouldShowImageTagFilters
} from './imageAssetPresentation';
import { useI18n } from '../../../i18n';

type ImageCollectionShelfProps = {
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  isAggregateScope: boolean;
};

export function ImageCollectionShelf({
  searchTerm,
  onSearchTermChange,
  isAggregateScope
}: ImageCollectionShelfProps) {
  const copy = useI18n();
  const { t } = copy;
  const controller = useImageCollectionShelfController(searchTerm, isAggregateScope);
  const [editing, setEditing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const imageFileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const showTagFilters = shouldShowImageTagFilters(controller.tagOptions.length, controller.imageCards.length);
  const handleImageFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;
    await controller.importImageFiles(files);
  };
  const openImageFilePicker = async () => {
    if (controller.imageIngestBusy) return;
    if (canUseNativePhotoLibraryPicker()) {
      const files = await pickNativePhotoLibraryFiles();
      if (files.length > 0) {
        await controller.importImageFiles(files);
      }
      return;
    }
    imageFileInputRef.current?.click();
  };
  const isFileDrag = (event: DragEvent<HTMLElement>) => event.dataTransfer?.types.includes('Files') ?? false;
  const handleDragEnter = (event: DragEvent<HTMLElement>) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setDragActive(true);
  };
  const handleDragOver = (event: DragEvent<HTMLElement>) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    if (!dragActive) setDragActive(true);
  };
  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragActive(false);
  };
  const handleDrop = async (event: DragEvent<HTMLElement>) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setDragActive(false);
    const files = event.dataTransfer?.files;
    if (!files?.length) return;
    await controller.importImageFiles(files);
  };
  const openImageUrlPrompt = () => {
    if (controller.imageIngestBusy) return;
    const url = window.prompt(t('collection.image.urlPrompt'));
    if (!url) return;
    void controller.importImageFromUrl(url);
  };

  return (
    <section
      className={`collection-shelf-stack collection-shelf-stack--image collection-media-section ${dragActive ? 'drag-active' : ''}`}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={(event) => { void handleDrop(event); }}
    >
      <input
        ref={imageFileInputRef}
        className="image-asset-file-input"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/*"
        multiple
        disabled={controller.imageIngestBusy}
        onChange={(event) => { void handleImageFileChange(event); }}
      />
      <WorkshopToolbar searchTerm={searchTerm} onSearchTermChange={onSearchTermChange}
        placeholder={t('collection.world.searchImageShort')} searchLabel={t('collection.world.searchImage')}
        primaryAction={{ label: t('collection.image.addImage'), disabled: controller.imageIngestBusy, onClick: () => { void openImageFilePicker(); } }}
        actions={[
          { label: t('collection.image.link'), disabled: controller.imageIngestBusy, onClick: openImageUrlPrompt },
          { label: editing ? t('collection.image.finishEditing') : t('collection.scope.edit'), onClick: () => setEditing(!editing) }
        ]} />
      {controller.imageIngestStatus ? (
        <div className={`image-asset-import-status ${controller.imageIngestStatus.tone}`} role="status">
          {controller.imageIngestStatus.text}
        </div>
      ) : null}
      {showTagFilters && <div className="image-library-filterbar">
      <ImageCollectionFilters
        showCollaboratorFilters={false}
        collaboratorFilter={controller.collaboratorFilter}
        collaboratorOptions={controller.collaboratorOptions}
        otherCount={controller.otherCount}
        showTagFilters={showTagFilters}
        tagFilter={controller.tagFilter}
        tagOptions={controller.tagOptions}
        onCollaboratorFilterChange={controller.setCollaboratorFilter}
        onTagFilterChange={controller.setTagFilter}
      />
      </div>}
      {controller.filteredCards.length > 0 ? (
        <ImageAssetGrid
          cardsExpanded={editing}
          cards={controller.filteredCards}
          onOpenCard={(card) => controller.openPreviewCard(card.id)}
          onDeleteCard={(cardId) => {
            const targetCard = controller.filteredCards.find((card) => card.id === cardId);
            const label = targetCard
              ? resolveImageAssetDisplayTitle(targetCard, controller.conversations, controller.collaborators, copy)
              : t('collection.image.deleteFallback');
            if (!window.confirm(t('collection.image.deleteConfirm', { title: label }))) return;
            controller.removeImageCard(cardId);
          }}
        />
      ) : (
        <CollectionEmptyStateWhisper
          as="div"
          className="collection-shelf-empty-state collection-media-empty"
          title={isAggregateScope ? t('collection.image.emptyAggregateTitle') : t('collection.image.emptyRoomTitle')}
          hint={isAggregateScope ? t('collection.image.emptyAggregateHint') : t('collection.image.emptyRoomHint')}
        />
      )}
      {controller.previewCard && (
        <ImageAssetPreview
          cards={controller.filteredCards}
          activeIndex={controller.previewCardIndex}
          onChangeCard={controller.changePreviewCard}
          onClose={controller.closePreviewCard}
          onSharePublished={controller.updateImageCard}
        />
      )}
    </section>
  );
}
