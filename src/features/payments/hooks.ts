import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useApi } from '@/api/ApiProvider';
import type { Destination, PaymentRequestInput, SaveBeneficiaryRequest } from '@/api/schemas';

import { qk } from '../queryKeys';

export function useBeneficiaries() {
  const api = useApi();
  return useQuery({ queryKey: qk.beneficiaries, queryFn: () => api.listBeneficiaries() });
}

export function useSaveBeneficiary() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({ mutationFn: (req: SaveBeneficiaryRequest) => api.saveBeneficiary(req), onSuccess: () => qc.invalidateQueries({ queryKey: qk.beneficiaries }) });
}

export function useDeleteBeneficiary() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => api.deleteBeneficiary(id), onSuccess: () => qc.invalidateQueries({ queryKey: qk.beneficiaries }) });
}

export function useLookupWelipaUser() {
  const api = useApi();
  return useMutation({ mutationFn: (handle: string) => api.lookupWelipaUser(handle) });
}

export function useReceiveDetails() {
  const api = useApi();
  return useQuery({ queryKey: qk.receive, queryFn: () => api.getReceiveDetails(), staleTime: 10 * 60_000 });
}

export function useCreatePaymentRequest() {
  const api = useApi();
  return useMutation({ mutationFn: (req: PaymentRequestInput) => api.createPaymentRequest(req) });
}

export function useResolveQr() {
  const api = useApi();
  return useMutation({ mutationFn: (payload: string) => api.resolveQr(payload) });
}

export function useFindMerchant() {
  const api = useApi();
  return useMutation({ mutationFn: (till: string) => api.findMerchantByTill(till) });
}

/** Sources the backend says can pay this merchant for this amount. Disabled until there is an amount. */
export function usePaymentOptions(merchantId: string | null, amount: string | null, currency: string | null) {
  const api = useApi();
  const enabled = !!merchantId && !!amount && !!currency;
  return useQuery({
    queryKey: qk.paymentOptions(merchantId ?? '', amount ?? '', currency ?? ''),
    enabled,
    queryFn: () => api.getPaymentOptions(merchantId as string, amount as string, currency as string),
    staleTime: 15_000,
  });
}

/** Sources that can pay this destination at all (the backend decides). Disabled with no destination. */
export function useSourceOptions(destination: Destination | null) {
  const api = useApi();
  return useQuery({
    queryKey: ['sourceOptions', destination],
    enabled: !!destination,
    queryFn: () => api.getSourceOptions(destination as Destination),
    staleTime: 30_000,
  });
}
