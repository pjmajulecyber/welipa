import { useQuery } from '@tanstack/react-query';

import { useApi } from '@/api/ApiProvider';
import type { TransferFilter } from '@/api/schemas';

import { qk } from '../queryKeys';
import { presentStatus } from './status';

export function useTransfers(filter?: TransferFilter) {
  const api = useApi();
  return useQuery({
    queryKey: qk.transfers(filter),
    queryFn: () => api.listTransfers(filter),
    // Keep unfinished transfers fresh on lists too.
    refetchInterval: (q) => (q.state.data?.items.some((t) => !presentStatus(t.status).terminal) ? 15_000 : false),
  });
}
