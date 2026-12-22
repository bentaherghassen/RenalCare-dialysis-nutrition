import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { useCareContext } from '../../app/providers/CareContextProvider';
import { SemanticStatus } from '../../features/auth/domain/types';

interface StatusIndicatorProps {
  status: SemanticStatus;
  label?: string;
}

const STATUS_STYLES: Record<
  SemanticStatus,
  {
    bg: string;
    text: string;
    Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  }
> = {
  safe: {
    bg: 'bg-[var(--rc-status-safe-bg)]',
    text: 'text-[var(--rc-status-safe)]',
    Icon: CheckCircle2,
  },
  caution: {
    bg: 'bg-[var(--rc-status-caution-bg)]',
    text: 'text-[var(--rc-status-caution)]',
    Icon: AlertTriangle,
  },
  alert: {
    bg: 'bg-[var(--rc-status-alert-bg)]',
    text: 'text-[var(--rc-status-alert)]',
    Icon: AlertCircle,
  },
  info: {
    bg: 'bg-[var(--rc-status-info-bg)]',
    text: 'text-[var(--rc-status-info)]',
    Icon: Info,
  },
};

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status,
  label,
}) => {
  const { t } = useCareContext();
  const style = STATUS_STYLES[status];
  const Icon = style.Icon;
  const textLabel = label ?? t.statusLabels[status];

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[14px] font-semibold leading-[1.3] ${style.bg} ${style.text}`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
      <span>{textLabel}</span>
    </span>
  );
};
