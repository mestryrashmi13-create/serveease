import {
  CheckCircle2,
  Clock,
  Hammer,
  AlertCircle,
  XCircle,
  Ban,
} from 'lucide-react';
import type { BookingStatus, ComplaintStatus, ProviderApprovalStatus } from '../../shared/types';

export function BookingStatusLabel({ status }: { status: BookingStatus }) {
  switch (status) {
    case 'Requested':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          Requested
        </span>
      );
    case 'Accepted':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7E78] whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#0D7E78] shrink-0" />
          Accepted
        </span>
      );
    case 'In Progress':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B2233] whitespace-nowrap">
          <Hammer className="w-3.5 h-3.5 text-[#0D7E78] shrink-0" />
          In Progress
        </span>
      );
    case 'Completed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          Completed
        </span>
      );
    case 'Rejected':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
          Rejected
        </span>
      );
    case 'Cancelled':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A6070] whitespace-nowrap">
          <Ban className="w-3.5 h-3.5 text-[#4A6070] shrink-0" />
          Cancelled
        </span>
      );
  }
}

export function ApprovalStatusLabel({ status }: { status: ProviderApprovalStatus }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        Approved
      </span>
    );
  }
  if (status === 'pending') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        Pending review
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 whitespace-nowrap">
      <Ban className="w-3.5 h-3.5 text-rose-600 shrink-0" />
      Suspended
    </span>
  );
}

export function ComplaintStatusLabel({ status }: { status: ComplaintStatus }) {
  switch (status) {
    case 'Open':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 whitespace-nowrap">
          <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
          Open
        </span>
      );
    case 'In Review':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          In Review
        </span>
      );
    case 'Resolved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          Resolved
        </span>
      );
    case 'Dismissed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A6070] whitespace-nowrap">
          <Ban className="w-3.5 h-3.5 text-[#4A6070] shrink-0" />
          Dismissed
        </span>
      );
  }
}

export function formatShortDate(isoOrDate: string): string {
  const date = isoOrDate.length === 10 ? new Date(`${isoOrDate}T12:00:00Z`) : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return isoOrDate;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
