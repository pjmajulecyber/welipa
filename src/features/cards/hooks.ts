import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useApi } from '@/api/ApiProvider';
import type { CardPreferences } from '@/api/schemas';

import { qk } from '../queryKeys';

export function useCards() {
  const api = useApi();
  return useQuery({ queryKey: qk.cards, queryFn: () => api.listCards() });
}

export function useCardPreferences() {
  const api = useApi();
  return useQuery({ queryKey: qk.cardPrefs, queryFn: () => api.getCardPreferences() });
}

export function useUpdateCardPreferences() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: Partial<CardPreferences>) => api.updateCardPreferences(p),
    onSuccess: (data) => qc.setQueryData(qk.cardPrefs, data),
  });
}

export function useSetDefaultCard() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api.setDefaultCard(id), onSuccess: () => qc.invalidateQueries({ queryKey: qk.cards }) });
}

export function useRemoveCard() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api.removeCard(id), onSuccess: () => qc.invalidateQueries({ queryKey: qk.cards }) });
}

export function useStartCardEnrollment() {
  const api = useApi();
  return useMutation({ mutationFn: () => api.startCardEnrollment() });
}

/** Polls an enrolment while the customer is on the processor's page. */
export function useCardEnrollment(id: string | null) {
  const api = useApi();
  const qc = useQueryClient();
  return useQuery({
    queryKey: ['cardEnrollment', id],
    enabled: !!id,
    queryFn: async () => {
      const e = await api.getCardEnrollment(id as string);
      if (e.status === 'COMPLETED') await qc.invalidateQueries({ queryKey: qk.cards });
      return e;
    },
    refetchInterval: (q) => (q.state.data && q.state.data.status !== 'PENDING' ? false : 2000),
    refetchOnWindowFocus: true,
  });
}
