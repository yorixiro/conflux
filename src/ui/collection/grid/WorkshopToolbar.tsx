import type { ReactNode } from 'react';
import { Icon } from '../../Icon';

type WorkshopToolbarProps = {
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  placeholder: string;
  children: ReactNode;
};

export function WorkshopToolbar({ searchTerm, onSearchTermChange, placeholder, children }: WorkshopToolbarProps) {
  return (
    <div className="workshop-library-toolbar">
      <label className="workshop-library-search">
        <Icon name="search" size={16} />
        <input type="search" value={searchTerm}
          onChange={(event) => onSearchTermChange(event.target.value)}
          aria-label={placeholder} placeholder={placeholder} />
      </label>
      {children}
    </div>
  );
}
