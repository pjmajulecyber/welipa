import type { MockTransfer, ScriptStep } from './db';
import type { Scenario } from './scenarios';

const S = 1000;

/** Status changes scheduled after the customer authorises, relative to that moment. */
export function scriptFor(scenario: Scenario): ScriptStep[] {
  const processing: ScriptStep[] = [
    { status: 'PROCESSING', atMs: 4 * S, note: null },
    { status: 'PENDING_PROVIDER', atMs: 7 * S, note: null },
  ];
  switch (scenario) {
    case 'insufficient_funds':
      return [
        { status: 'PROCESSING', atMs: 4 * S, note: null },
        {
          status: 'REJECTED',
          atMs: 8 * S,
          note: null,
          failureCode: 'INSUFFICIENT_FUNDS',
          failureReason: 'M-Pesa said there was not enough money in the account. No money left your account.',
        },
      ];
    case 'timeout_then_success':
      return [
        ...processing,
        { status: 'UNKNOWN', atMs: 15 * S, note: 'No response from M-Pesa in time.' },
        { status: 'RECONCILING', atMs: 20 * S, note: null },
        { status: 'SUCCESSFUL', atMs: 40 * S, note: null },
      ];
    case 'timeout_then_failed':
      return [
        ...processing,
        { status: 'UNKNOWN', atMs: 15 * S, note: 'No response from M-Pesa in time.' },
        { status: 'RECONCILING', atMs: 20 * S, note: null },
        {
          status: 'FAILED',
          atMs: 40 * S,
          note: null,
          failureCode: 'PROVIDER_DECLINED',
          failureReason: 'M-Pesa confirmed the payment did not go through. No money left your account.',
        },
      ];
    case 'authorization_expired':
      return [{ status: 'EXPIRED', atMs: 20 * S, note: null }];
    case 'reversal':
      return [
        ...processing,
        { status: 'REVERSAL_PENDING', atMs: 15 * S, note: 'CRDB Bank returned the payment.' },
        { status: 'REVERSED', atMs: 30 * S, note: null },
      ];
    default:
      return [...processing, { status: 'SUCCESSFUL', atMs: 12 * S, note: null }];
  }
}

const CANCELLABLE = new Set(['CREATED', 'VALIDATING', 'QUOTED', 'AWAITING_AUTHORIZATION']);
const DISPUTABLE = new Set(['SUCCESSFUL', 'FAILED', 'REJECTED', 'REVERSED', 'MANUAL_REVIEW']);

/** Applies every scheduled step whose time has passed. Pure apart from mutating `t`. Returns true if changed. */
export function advance(t: MockTransfer, now: number): boolean {
  let changed = false;
  if (t.scriptAnchored) {
    while (t.script.length > 0 && (t.script[0]?.atMs ?? Infinity) <= now) {
      const step = t.script.shift() as ScriptStep;
      t.status = step.status;
      t.timeline.push({ status: step.status, at: new Date(step.atMs).toISOString(), note: step.note });
      t.updatedAt = new Date(step.atMs).toISOString();
      if (step.failureCode) t.failureCode = step.failureCode;
      if (step.failureReason) t.failureReason = step.failureReason;
      if (step.status === 'SUCCESSFUL' && !t.providerReference) {
        t.providerReference = `SL${t.id.replace(/[^A-Z0-9]/gi, '').slice(-8).toUpperCase()}`;
      }
      changed = true;
    }
  } else if (t.status === 'AWAITING_AUTHORIZATION' && t.authorization && Date.parse(t.authorization.expiresAt) <= now) {
    t.status = 'EXPIRED';
    t.timeline.push({ status: 'EXPIRED', at: t.authorization.expiresAt, note: null });
    t.updatedAt = t.authorization.expiresAt;
    changed = true;
  }
  t.cancellable = CANCELLABLE.has(t.status) && !t.scriptAnchored;
  t.disputable = DISPUTABLE.has(t.status);
  return changed;
}

/** Anchor relative script times to the moment of authorisation. */
export function anchor(t: MockTransfer, now: number) {
  t.script = t.script.map((s) => ({ ...s, atMs: now + s.atMs }));
  t.scriptAnchored = true;
}
