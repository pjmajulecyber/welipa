import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { create } from 'zustand';

import { useApi } from '@/api/ApiProvider';
import type { IdDocumentType, KycDocumentUpload, KycStartRequest } from '@/api/schemas';

import { qk } from '../queryKeys';

export function useKycStatus() {
  const api = useApi();
  return useQuery({
    queryKey: qk.kyc,
    queryFn: () => api.getKycStatus(),
    refetchInterval: (q) => (q.state.data && ['SUBMITTED', 'UNDER_REVIEW'].includes(q.state.data.status) ? 4000 : false),
  });
}

export function useStartKyc() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: KycStartRequest) => api.startKyc(req),
    onSuccess: (s) => {
      qc.setQueryData(qk.kyc, s);
      void qc.invalidateQueries({ queryKey: qk.me });
    },
  });
}

export function useUploadKycDocument() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (doc: KycDocumentUpload) => api.uploadKycDocument(doc),
    onSuccess: (s) => {
      qc.setQueryData(qk.kyc, s);
      void qc.invalidateQueries({ queryKey: qk.me });
    },
  });
}

/** The ID type chosen on the details step, so the documents step knows if a back photo is needed. */
export const useKycDraft = create<{ docType: IdDocumentType | null; setDocType: (d: IdDocumentType) => void }>()((set) => ({
  docType: null,
  setDocType: (docType) => set({ docType }),
}));

/** Parses DD/MM/YYYY into YYYY-MM-DD, requiring a real date and age 18+. */
export function parseDob(input: string, now = new Date()): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(input.trim());
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  const eighteen = new Date(Date.UTC(now.getUTCFullYear() - 18, now.getUTCMonth(), now.getUTCDate()));
  if (date > eighteen || y < 1900) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
