import { useQuery } from '@tanstack/react-query';

import { useApi } from '@/api/ApiProvider';

import { qk } from '../queryKeys';

export function useMe() {
  const api = useApi();
  return useQuery({ queryKey: qk.me, queryFn: () => api.getMe(), staleTime: 5 * 60_000 });
}
