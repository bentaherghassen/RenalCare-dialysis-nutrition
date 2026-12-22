import React from 'react';
import { CareModality } from '../../features/auth/domain/types';

interface ModalityBadgeProps {
  modality: CareModality;
  label: string;
}

export const ModalityBadge: React.FC<ModalityBadgeProps> = ({
  modality,
  label,
}) => {
  return (
    <span
      className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[var(--rc-secondary-teal-tint)] px-3 py-1.5 text-[14px] font-semibold leading-[1.3] text-[var(--rc-secondary-teal)]"
      aria-label={`Active modality: ${modality} - ${label}`}
    >
      {label}
    </span>
  );
};
