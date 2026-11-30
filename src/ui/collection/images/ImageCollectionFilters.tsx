import type { CodeFilterOption } from '../../../app/collection/codeCollectionFilterModel';
import type { ImageCollaboratorFilter, ImageTagFilter } from '../../../app/collection/imageCollectionFilterModel';
import { useI18n } from '../../../i18n';

type ImageCollectionFiltersProps = {
  showCollaboratorFilters: boolean;
  collaboratorFilter: ImageCollaboratorFilter;
  collaboratorOptions: CodeFilterOption[];
  otherCount: number;
  showTagFilters: boolean;
  tagFilter: ImageTagFilter;
  tagOptions: CodeFilterOption[];
  onCollaboratorFilterChange: (value: ImageCollaboratorFilter) => void;
  onTagFilterChange: (value: ImageTagFilter) => void;
};

export function ImageCollectionFilters({
  showCollaboratorFilters,
  collaboratorFilter,
  collaboratorOptions,
  otherCount,
  showTagFilters,
  tagFilter,
  tagOptions,
  onCollaboratorFilterChange,
  onTagFilterChange
}: ImageCollectionFiltersProps) {
  const { t } = useI18n();
  if (!showCollaboratorFilters && !showTagFilters) return null;

  return (
    <div className="image-library-filters">
      {showCollaboratorFilters && (
        <select aria-label={t('collection.image.filterRole')}
          value={collaboratorFilter}
          onChange={(event) => onCollaboratorFilterChange(event.target.value)}>
          <option value="all">{t('collection.image.filterRole')}</option>
          {collaboratorOptions.map((option) => (
            <option key={option.id} value={option.id}>{option.label}</option>
          ))}
          {otherCount > 0 && <option value="other">{t('collection.image.filterOther')}</option>}
        </select>
      )}
      {showTagFilters && (
        <select aria-label={t('collection.image.filterAllTags')}
          value={tagFilter} onChange={(event) => onTagFilterChange(event.target.value as ImageTagFilter)}>
          <option value="all">{t('collection.image.filterAllTags')}</option>
          {tagOptions.map((option) => (
            <option key={option.id} value={option.id}>{option.label}</option>
          ))}
        </select>
      )}
    </div>
  );
}
