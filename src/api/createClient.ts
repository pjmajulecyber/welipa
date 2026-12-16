import { z } from 'zod';

import { logger } from '@/lib/logger';

import type { ApiClient } from './client';
import { ApiError, toApiErrorCode } from './errors';
import {
  AccountSchema,
  AccountTransactionSchema,
  AccountVerificationSchema,
  ApiErrorBodySchema,
  BeneficiarySchema,
  CardEnrollmentSchema,
  CardPreferencesSchema,
  CardSchema,
  MerchantDetailsSchema,
  PaymentOptionsSchema,
  PayoutAccountsSchema,
  SourceOptionsSchema,
  SpendingSummarySchema,
  PaymentRequestSchema,
  ReceiveDetailsSchema,
  ResolvedQrSchema,
  WalletEntrySchema,
  WalletLimitsSchema,
  WalletSchema,
  WalletStatementSchema,
  WelipaUserSchema,
  AuthResultSchema,
  BalanceSchema,
  ConnectAccountResultSchema,
  ConnectionMethodSchema,
  ConsentSchema,
  DeviceSchema,
  DisputeSchema,
  ProviderRequestSchema,
  KycStatusSchema,
  MeSchema,
  NotificationSchema,
  NotificationSettingsSchema,
  OtpChallengeSchema,
  paginated,
  ProviderCapabilitiesSchema,
  ProviderSchema,
  QuoteSchema,
  TokensSchema,
  TransferSchema,
} from './schemas';
import type { Transport, TransportRequest } from './transport';

export type TokenStore = {
  getAccessToken(): Promise<string | null>;
  getRefreshToken(): Promise<string | null>;
  setTokens(tokens: z.infer<typeof TokensSchema>): Promise<void>;
  clear(): Promise<void>;
};

export type ClientOptions = {
  transport: Transport;
  tokens: TokenStore;
  /** Called when the session can't be refreshed. The app returns to sign-in. */
  onSessionExpired?: () => void;
};

const Empty = z.unknown();
const PUBLIC_PATHS = ['/auth/register', '/auth/verify-phone', '/auth/login', '/auth/refresh', '/auth/recovery'];

/**
 * The single ApiClient implementation. It adds auth, refreshes once on SESSION_EXPIRED,
 * maps error bodies to ApiError and validates every response with Zod. Mock and HTTP
 * differ only in the transport they pass in.
 */
export function createApiClient({ transport, tokens, onSessionExpired }: ClientOptions): ApiClient {
  let refreshing: Promise<boolean> | null = null;

  async function tryRefresh(): Promise<boolean> {
    if (!refreshing) {
      refreshing = (async () => {
        const rt = await tokens.getRefreshToken();
        if (!rt) return false;
        try {
          const res = await transport({ method: 'POST', path: '/auth/refresh', body: { refreshToken: rt } });
          if (res.status >= 400) return false;
          await tokens.setTokens(TokensSchema.parse(res.body));
          return true;
        } catch {
          return false;
        }
      })().finally(() => {
        setTimeout(() => (refreshing = null), 0);
      });
    }
    return refreshing;
  }

  async function send<T extends z.ZodType>(schema: T, req: TransportRequest, retried = false): Promise<z.infer<T>> {
    const headers: Record<string, string> = { ...(req.headers ?? {}) };
    if (!PUBLIC_PATHS.includes(req.path)) {
      const at = await tokens.getAccessToken();
      if (at) headers.Authorization = `Bearer ${at}`;
    }
    const res = await transport({ ...req, headers });

    if (res.status >= 400) {
      const parsed = ApiErrorBodySchema.safeParse(res.body);
      const code = parsed.success ? toApiErrorCode(parsed.data.error.code) : res.status === 401 ? 'UNAUTHORIZED' : 'SERVER_ERROR';
      const err = new ApiError(code, res.status, parsed.success ? parsed.data.error.message : undefined, parsed.success ? (parsed.data.error.details ?? {}) : {});
      if ((code === 'SESSION_EXPIRED' || code === 'UNAUTHORIZED') && !PUBLIC_PATHS.includes(req.path)) {
        if (!retried && (await tryRefresh())) return send(schema, req, true);
        await tokens.clear();
        onSessionExpired?.();
        throw new ApiError('SESSION_EXPIRED', res.status);
      }
      throw err;
    }

    const parsed = schema.safeParse(res.body);
    if (!parsed.success) {
      logger.error(
        `Response failed validation: ${req.method} ${req.path.replace(/\/[\w-]{8,}/g, '/:id')}`,
        parsed.error.issues.map((i) => i.path.join('.')),
      );
      throw new ApiError('SERVER_ERROR', res.status, 'Invalid response from server');
    }
    return parsed.data;
  }

  const enc = encodeURIComponent;

  return {
    register: (body) => send(OtpChallengeSchema, { method: 'POST', path: '/auth/register', body }),
    verifyPhone: (body) => send(AuthResultSchema, { method: 'POST', path: '/auth/verify-phone', body }),
    login: (body) => send(OtpChallengeSchema, { method: 'POST', path: '/auth/login', body }),
    refresh: (refreshToken) => send(TokensSchema, { method: 'POST', path: '/auth/refresh', body: { refreshToken } }),
    logout: async () => {
      await send(Empty, { method: 'POST', path: '/auth/logout' });
    },
    startRecovery: (body) => send(OtpChallengeSchema, { method: 'POST', path: '/auth/recovery', body }),

    getMe: () => send(MeSchema, { method: 'GET', path: '/me' }),
    updateMe: (body) => send(MeSchema, { method: 'PATCH', path: '/me', body }),
    listDevices: () => send(z.array(DeviceSchema), { method: 'GET', path: '/me/devices' }),
    removeDevice: async (id) => {
      await send(Empty, { method: 'DELETE', path: `/me/devices/${enc(id)}` });
    },

    startKyc: (body) => send(KycStatusSchema, { method: 'POST', path: '/kyc/start', body }),
    getKycStatus: () => send(KycStatusSchema, { method: 'GET', path: '/kyc/status' }),
    uploadKycDocument: (body) => send(KycStatusSchema, { method: 'POST', path: '/kyc/documents', body }),

    listProviders: () => send(z.array(ProviderSchema), { method: 'GET', path: '/providers' }),
    getProviderCapabilities: (id) => send(ProviderCapabilitiesSchema, { method: 'GET', path: `/providers/${enc(id)}/capabilities` }),
    getConnectionMethods: (id) => send(z.array(ConnectionMethodSchema), { method: 'GET', path: `/providers/${enc(id)}/connection-methods` }),
    requestProvider: (body) => send(ProviderRequestSchema, { method: 'POST', path: '/provider-requests', body }),

    connectAccount: (body) => send(ConnectAccountResultSchema, { method: 'POST', path: '/accounts/connect', body }),
    startAccountVerification: (id) => send(AccountVerificationSchema, { method: 'POST', path: `/accounts/${enc(id)}/verification` }),
    verifyAccount: (id, body) => send(AccountSchema, { method: 'POST', path: `/accounts/${enc(id)}/verify`, body }),
    listAccounts: () => send(z.array(AccountSchema), { method: 'GET', path: '/accounts' }),
    getAccount: (id) => send(AccountSchema, { method: 'GET', path: `/accounts/${enc(id)}` }),
    getBalance: (id, opts) => send(BalanceSchema, { method: 'GET', path: `/accounts/${enc(id)}/balance`, query: opts?.refresh ? { refresh: true } : undefined }),
    listAccountTransactions: (id, cursor) => send(paginated(AccountTransactionSchema), { method: 'GET', path: `/accounts/${enc(id)}/transactions`, query: { cursor } }),
    disconnectAccount: async (id) => {
      await send(Empty, { method: 'DELETE', path: `/accounts/${enc(id)}` });
    },

    createQuote: (body) => send(QuoteSchema, { method: 'POST', path: '/transfers/quote', body }),
    createTransfer: (body, idempotencyKey) => send(TransferSchema, { method: 'POST', path: '/transfers', body, headers: { 'Idempotency-Key': idempotencyKey } }),
    listTransfers: (filter) => send(paginated(TransferSchema), { method: 'GET', path: '/transfers', query: filter }),
    getTransfer: (id) => send(TransferSchema, { method: 'GET', path: `/transfers/${enc(id)}` }),
    authorizeTransfer: (id) => send(TransferSchema, { method: 'POST', path: `/transfers/${enc(id)}/authorize` }),
    cancelTransfer: (id) => send(TransferSchema, { method: 'POST', path: `/transfers/${enc(id)}/cancel` }),
    disputeTransfer: (id, body) => send(DisputeSchema, { method: 'POST', path: `/transfers/${enc(id)}/dispute`, body }),

    getWallet: async () => {
      try {
        return await send(WalletSchema, { method: 'GET', path: '/wallet' });
      } catch (e) {
        if (e instanceof ApiError && e.code === 'NOT_FOUND') return null;
        throw e;
      }
    },
    listWalletEntries: (currency, cursor) => send(paginated(WalletEntrySchema), { method: 'GET', path: '/wallet/entries', query: { currency, cursor } }),
    getWalletLimits: () => send(WalletLimitsSchema, { method: 'GET', path: '/wallet/limits' }),
    createWalletStatement: (body) => send(WalletStatementSchema, { method: 'POST', path: '/wallet/statements', body }),

    lookupWelipaUser: (handle) => send(WelipaUserSchema, { method: 'GET', path: '/recipients/lookup', query: { handle } }),
    listBeneficiaries: () => send(z.array(BeneficiarySchema), { method: 'GET', path: '/beneficiaries' }),
    saveBeneficiary: (body) => send(BeneficiarySchema, { method: 'POST', path: '/beneficiaries', body }),
    deleteBeneficiary: async (id) => {
      await send(Empty, { method: 'DELETE', path: `/beneficiaries/${enc(id)}` });
    },
    getReceiveDetails: () => send(ReceiveDetailsSchema, { method: 'GET', path: '/me/receive' }),
    createPaymentRequest: (body) => send(PaymentRequestSchema, { method: 'POST', path: '/payment-requests', body }),

    resolveQr: (payload) => send(ResolvedQrSchema, { method: 'POST', path: '/qr/resolve', body: { payload } }),
    findMerchantByTill: (till) => send(MerchantDetailsSchema, { method: 'GET', path: '/merchants/lookup', query: { till } }),
    getPaymentOptions: (merchantId, amount, currency) => send(PaymentOptionsSchema, { method: 'GET', path: `/merchants/${enc(merchantId)}/payment-options`, query: { amount, currency } }),

    getSourceOptions: (destination) => send(SourceOptionsSchema, { method: 'POST', path: '/payment-options', body: { destination } }),
    getWalletPayoutAccounts: (currency) => send(PayoutAccountsSchema, { method: 'GET', path: '/wallet/payout-accounts', query: { currency } }),

    getSpendingSummary: (from) => send(SpendingSummarySchema, { method: 'GET', path: '/insights/spending', query: { from } }),

    listCards: () => send(z.array(CardSchema), { method: 'GET', path: '/cards' }),
    startCardEnrollment: () => send(CardEnrollmentSchema, { method: 'POST', path: '/cards/enrollments' }),
    getCardEnrollment: (id) => send(CardEnrollmentSchema, { method: 'GET', path: `/cards/enrollments/${enc(id)}` }),
    setDefaultCard: (id) => send(CardSchema, { method: 'POST', path: `/cards/${enc(id)}/default` }),
    removeCard: async (id) => {
      await send(Empty, { method: 'DELETE', path: `/cards/${enc(id)}` });
    },
    getCardPreferences: () => send(CardPreferencesSchema, { method: 'GET', path: '/cards/preferences' }),
    updateCardPreferences: (body) => send(CardPreferencesSchema, { method: 'PATCH', path: '/cards/preferences', body }),

    listNotifications: () => send(z.array(NotificationSchema), { method: 'GET', path: '/notifications' }),
    markNotificationRead: async (id) => {
      await send(Empty, { method: 'POST', path: `/notifications/${enc(id)}/read` });
    },
    getNotificationSettings: () => send(NotificationSettingsSchema, { method: 'GET', path: '/me/notification-settings' }),
    updateNotificationSettings: (body) => send(NotificationSettingsSchema, { method: 'PATCH', path: '/me/notification-settings', body }),
    setAccountAlias: (id, alias) => send(AccountSchema, { method: 'PATCH', path: `/accounts/${enc(id)}`, body: { alias } }),
    setDefaultAccount: (id) => send(AccountSchema, { method: 'POST', path: `/accounts/${enc(id)}/default` }),
    getConsent: (id) => send(ConsentSchema, { method: 'GET', path: `/accounts/${enc(id)}/consent` }),
    updateConsent: (id, permissions) => send(ConsentSchema, { method: 'PUT', path: `/accounts/${enc(id)}/consent`, body: { permissions } }),
  };
}
