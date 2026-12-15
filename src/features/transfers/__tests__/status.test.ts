import { KNOWN_TRANSFER_STATUSES } from '@/api/schemas';

import { presentStatus, statusLabelKey } from '../status';

describe('transfer status mapping', () => {
  it.each([
    ['CREATED', 'preparing'],
    ['VALIDATING', 'preparing'],
    ['QUOTED', 'preparing'],
    ['AWAITING_AUTHORIZATION', 'awaitingApproval'],
    ['PROCESSING', 'inProgress'],
    ['PENDING_PROVIDER', 'inProgress'],
    ['SUCCESSFUL', 'completed'],
    ['REJECTED', 'notCompleted'],
    ['FAILED', 'notCompleted'],
    ['EXPIRED', 'expired'],
    ['UNKNOWN', 'checking'],
    ['RECONCILING', 'checking'],
    ['MANUAL_REVIEW', 'checking'],
    ['REVERSAL_PENDING', 'reversalPending'],
    ['REVERSED', 'reversed'],
  ])('%s → %s', (api, customer) => {
    expect(presentStatus(api).key).toBe(customer);
  });

  it('covers every known status', () => {
    for (const s of KNOWN_TRANSFER_STATUSES) expect(presentStatus(s)).toBeDefined();
  });

  it('treats unrecognised statuses as Checking, never failed or completed', () => {
    for (const s of ['SETTLED', 'success', '', 'toString', '__proto__', 'constructor']) {
      const p = presentStatus(s);
      expect(p.key).toBe('checking');
      expect(p.moneyArrived).toBe(false);
      expect(p.terminal).toBe(false);
    }
  });

  it('only SUCCESSFUL means money arrived', () => {
    const arrived = KNOWN_TRANSFER_STATUSES.filter((s) => presentStatus(s).moneyArrived);
    expect(arrived).toEqual(['SUCCESSFUL']);
  });

  it('timeouts show as Checking with a hint', () => {
    expect(statusLabelKey('UNKNOWN')).toEqual({ label: 'status.checking', hint: 'status.checking_hint' });
    expect(presentStatus('UNKNOWN').needsAttention).toBe(true);
  });
});
