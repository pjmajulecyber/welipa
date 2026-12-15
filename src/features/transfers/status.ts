/**
 * THE mapping from API transfer status to what the customer sees. Keep it in this file only.
 * Unrecognised statuses are shown as "Checking" — never as failed or completed.
 */

export type CustomerStatus =
  | 'preparing'
  | 'awaitingApproval'
  | 'inProgress'
  | 'completed'
  | 'notCompleted'
  | 'expired'
  | 'checking'
  | 'reversalPending'
  | 'reversed';

export type StatusTone = 'neutral' | 'pending' | 'success' | 'danger' | 'checking';

export type StatusIcon = 'ellipsis-horizontal' | 'phone-portrait-outline' | 'time-outline' | 'checkmark-circle' | 'close-circle' | 'alarm-outline' | 'help-circle-outline' | 'return-down-back-outline';

export type StatusPresentation = {
  key: CustomerStatus;
  tone: StatusTone;
  icon: StatusIcon;
  /** Final from the customer's point of view: polling can stop. */
  terminal: boolean;
  /** Shown above everything else on Home. */
  needsAttention: boolean;
  /** Money confirmed delivered. Only ever true for SUCCESSFUL. */
  moneyArrived: boolean;
};

const P = (key: CustomerStatus, tone: StatusTone, icon: StatusIcon, terminal: boolean, needsAttention: boolean, moneyArrived = false): StatusPresentation => ({
  key,
  tone,
  icon,
  terminal,
  needsAttention,
  moneyArrived,
});

const PREPARING = P('preparing', 'neutral', 'ellipsis-horizontal', false, false);
const CHECKING = P('checking', 'checking', 'help-circle-outline', false, true);

const MAP: Record<string, StatusPresentation> = {
  CREATED: PREPARING,
  VALIDATING: PREPARING,
  QUOTED: PREPARING,
  AWAITING_AUTHORIZATION: P('awaitingApproval', 'pending', 'phone-portrait-outline', false, true),
  PROCESSING: P('inProgress', 'pending', 'time-outline', false, true),
  PENDING_PROVIDER: P('inProgress', 'pending', 'time-outline', false, true),
  SUCCESSFUL: P('completed', 'success', 'checkmark-circle', true, false, true),
  REJECTED: P('notCompleted', 'danger', 'close-circle', true, false),
  FAILED: P('notCompleted', 'danger', 'close-circle', true, false),
  EXPIRED: P('expired', 'neutral', 'alarm-outline', true, false),
  UNKNOWN: CHECKING,
  RECONCILING: CHECKING,
  MANUAL_REVIEW: CHECKING,
  REVERSAL_PENDING: P('reversalPending', 'pending', 'return-down-back-outline', false, true),
  REVERSED: P('reversed', 'neutral', 'return-down-back-outline', true, false),
};

export function presentStatus(status: string): StatusPresentation {
  return Object.prototype.hasOwnProperty.call(MAP, status) ? (MAP[status] as StatusPresentation) : CHECKING;
}

/** i18n keys for label and explanation. */
export function statusLabelKey(status: string) {
  const { key } = presentStatus(status);
  return { label: `status.${key}` as const, hint: `status.${key}_hint` as const };
}

/** Activity filter groups, built from the same mapping. */
export type ActivityFilter = 'all' | 'inProgress' | 'checking' | 'completed' | 'notCompleted';

const FILTER_OF: Record<CustomerStatus, Exclude<ActivityFilter, 'all'>> = {
  preparing: 'inProgress',
  awaitingApproval: 'inProgress',
  inProgress: 'inProgress',
  reversalPending: 'inProgress',
  checking: 'checking',
  completed: 'completed',
  notCompleted: 'notCompleted',
  expired: 'notCompleted',
  reversed: 'notCompleted',
};

export function matchesFilter(status: string, filter: ActivityFilter): boolean {
  return filter === 'all' || FILTER_OF[presentStatus(status).key] === filter;
}
