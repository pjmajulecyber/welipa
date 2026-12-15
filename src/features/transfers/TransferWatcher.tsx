import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { useApi } from '@/api/ApiProvider';

import { qk } from '../queryKeys';
import { recoverPending } from './submit';

/** Result of recovering a submission after a restart, shown once on the Transfer tab. */
export const useRecoveryNotice = create<{ notice: 'sent' | 'notSent' | null; transferId: string | null; set: (n: 'sent' | 'notSent' | null, id?: string | null) => void }>((set) => ({
  notice: null,
  transferId: null,
  set: (notice, transferId = null) => set({ notice, transferId }),
}));

/**
 * Mounted while signed in. If the app was closed (or the reply lost) after Send was pressed,
 * this re-sends the saved submission with the same Idempotency-Key: the server returns the
 * original transfer if it has it, so a second payment can't be created.
 */
export function TransferWatcher() {
  const api = useApi();
  const qc = useQueryClient();
  const setNotice = useRecoveryNotice((s) => s.set);

  useEffect(() => {
    let running = false;
    const run = async () => {
      if (running) return;
      running = true;
      try {
        const outcome = await recoverPending(api);
        if (!outcome) return;
        if (outcome.kind === 'created') {
          setNotice('sent', outcome.transfer.id);
          qc.setQueryData(qk.transfer(outcome.transfer.id), outcome.transfer);
          await qc.invalidateQueries({ queryKey: qk.transfersAll });
        } else if (outcome.kind === 'rejected') {
          setNotice('notSent');
        }
      } finally {
        running = false;
        await qc.invalidateQueries({ queryKey: ['transfers', 'pending-submission'] });
      }
    };
    void run();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void run();
    });
    return () => sub.remove();
  }, [api, qc, setNotice]);

  return null;
}
