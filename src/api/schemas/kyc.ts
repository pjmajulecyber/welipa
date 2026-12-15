import { z } from 'zod';

import { IdSchema, IsoDateSchema } from './common';
import { KycStatusValueSchema } from './auth';

export const IdDocumentTypeSchema = z.enum(['NIDA', 'PASSPORT', 'DRIVING_LICENCE', 'VOTER_ID']);
export type IdDocumentType = z.infer<typeof IdDocumentTypeSchema>;

export const KycStartRequestSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  documentType: IdDocumentTypeSchema,
  documentNumber: z.string().min(4),
});
export type KycStartRequest = z.infer<typeof KycStartRequestSchema>;

export const KycDocumentSideSchema = z.enum(['FRONT', 'BACK', 'SELFIE']);
export type KycDocumentSide = z.infer<typeof KycDocumentSideSchema>;

export const KycDocumentUploadSchema = z.object({
  side: KycDocumentSideSchema,
  /** Local URI of the captured image. The HTTP transport uploads it as multipart. */
  uri: z.string().min(1),
});
export type KycDocumentUpload = z.infer<typeof KycDocumentUploadSchema>;

export const KycStatusSchema = z.object({
  status: KycStatusValueSchema,
  submittedAt: IsoDateSchema.nullable(),
  decidedAt: IsoDateSchema.nullable(),
  rejectionReason: z.string().nullable(),
  documentsReceived: z.array(KycDocumentSideSchema),
  caseId: IdSchema.nullable(),
});
export type KycStatus = z.infer<typeof KycStatusSchema>;
