import React from 'react';
import { FoodFilterTag } from '../../../auth/domain/types';
import { RENAL_COPY } from '../../../../data/renalCopy';

interface FilterChipBarProps {
  availableTags: FoodFilterTag[];
  selectedTags: FoodFilterTag[];
  onToggleTag: (tag: FoodFilterTag) => void;
  onResetAll: () => void;
}

export const FilterChipBar: React.FC<FilterChipBarProps> = ({
  availableTags,
  selectedTags,
  onToggleTag,
  onResetAll,
}) => {
  const isAllSelected = selectedTags.length === 0;

  return (
    <div
      role="group"
      aria-label="Filter foods by renal target"
      className="flex flex-wrap items-center gap-2"
    >
      <button
        type="button"
        onClick={onResetAll}
        aria-pressed={isAllSelected}
        className={`inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-full px-3.5 py-2 text-[14px] font-semibold transition-colors ${
          isAllSelected
            ? 'border border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
            : 'border border-transparent bg-[var(--rc-surface-subtle)] text-[var(--rc-body)] hover:bg-[var(--rc-divider-soft)]'
        }`}
      >
        {RENAL_COPY.mealCheck.allFilterLabel}
      </button>

      {availableTags.map((tag) => {
        const active = selectedTags.includes(tag);
        return (
          <button
            key={tag}
            type="button"
            onClick={() => onToggleTag(tag)}
            aria-pressed={active}
            className={`inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-full px-3.5 py-2 text-[14px] font-semibold transition-colors ${
              active
                ? 'border border-[var(--rc-primary)] bg-[var(--rc-primary-tint)] text-[var(--rc-primary)]'
                : 'border border-transparent bg-[var(--rc-surface-subtle)] text-[var(--rc-body)] hover:bg-[var(--rc-divider-soft)]'
            }`}
          >
            {tag}
          </button>
        );
      })}
    </div>
  );
};
