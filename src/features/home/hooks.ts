import { useQuery } from '@tanstack/react-query';

import { useApi } from '@/api/ApiProvider';

/** Start of the current month, local time, as the spending summary's period. */
export function monthStart(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export function useSpendingSummary() {
  const api = useApi();
  const from = monthStart(new Date()).toISOString();
  return useQuery({ queryKey: ['spending', from], queryFn: () => api.getSpendingSummary(from), staleTime: 60_000 });
}
