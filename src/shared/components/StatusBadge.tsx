import { CheckCircle2, Clock, FileCheck2, MinusCircle, RefreshCw } from 'lucide-react';
import type { SyncState } from '../types.ts';

const STATUS_META: Record<
  SyncState,
  {
    label: string;
    className: string;
    Icon: typeof CheckCircle2;
  }
> = {
  updated: {
    label: 'Updated',
    className: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    Icon: CheckCircle2,
  },
  ready: {
    label: 'Ready',
    className: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    Icon: FileCheck2,
  },
  needs_update: {
    label: 'Needs Update',
    className: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    Icon: RefreshCw,
  },
  pending: {
    label: 'Pending',
    className: 'text-[#A1A1AA] bg-[#1C1C20] border-[#2F2F36]',
    Icon: Clock,
  },
  skipped: {
    label: 'Skipped',
    className: 'text-[#71717A] bg-[#151518] border-[#26262B]',
    Icon: MinusCircle,
  },
};

export function getStatusLabel(status: SyncState): string {
  return STATUS_META[status].label;
}

export function StatusBadge({
  status,
  compact = false,
}: {
  status: SyncState;
  compact?: boolean;
}) {
  const meta = STATUS_META[status];
  const Icon = meta.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border font-medium whitespace-nowrap shrink-0 ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${meta.className}`}
    >
      <Icon className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} />
      <span>{meta.label}</span>
    </span>
  );
}
