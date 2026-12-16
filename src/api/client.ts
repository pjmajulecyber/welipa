import type {
  Account,
  AccountTransaction,
  AccountVerification,
  AppNotification,
  AuthResult,
  Balance,
  ConnectAccountRequest,
  ConnectAccountResult,
  ConnectionMethod,
  Consent,
  CreateTransferRequest,
  Device,
  Dispute,
  DisputeRequest,
  KycDocumentUpload,
  KycStartRequest,
  KycStatus,
  LoginRequest,
  Me,
  NotificationSettings,
  OtpChallenge,
  Permission,
  Provider,
  ProviderCapabilities,
  ProviderRequest,
  ProviderRequestInput,
  Quote,
  QuoteRequest,
  RecoveryRequest,
  RegisterRequest,
  Tokens,
  Transfer,
  TransferFilter,
  UpdateMeRequest,
  VerifyAccountRequest,
  VerifyPhoneRequest,
} from './schemas';

export type Page<T> = { items: T[]; nextCursor: string | null };

/**
 * Everything the app can ask of the backend. Screens never see this directly:
 * they use feature hooks, which call `useApi()`.
 *
 * Methods marked "needs backend contract" have no agreed endpoint yet.
 */
export interface ApiClient {
  // Auth
  register(req: RegisterRequest): Promise<OtpChallenge>;
  verifyPhone(req: VerifyPhoneRequest): Promise<AuthResult>;
  login(req: LoginRequest): Promise<OtpChallenge>;
  refresh(refreshToken: string): Promise<Tokens>;
  logout(): Promise<void>;
  startRecovery(req: RecoveryRequest): Promise<OtpChallenge>;

  // Profile
  getMe(): Promise<Me>;
  updateMe(req: UpdateMeRequest): Promise<Me>;
  listDevices(): Promise<Device[]>;
  removeDevice(id: string): Promise<void>;

  // KYC
  startKyc(req: KycStartRequest): Promise<KycStatus>;
  getKycStatus(): Promise<KycStatus>;
  uploadKycDocument(doc: KycDocumentUpload): Promise<KycStatus>;

  // Providers
  listProviders(): Promise<Provider[]>;
  getProviderCapabilities(providerId: string): Promise<ProviderCapabilities>;
  getConnectionMethods(providerId: string): Promise<ConnectionMethod[]>;
  /** Needs backend contract: record a customer's request to add a provider. Does not integrate anything. */
  requestProvider(req: ProviderRequestInput): Promise<ProviderRequest>;

  // Accounts
  connectAccount(req: ConnectAccountRequest): Promise<ConnectAccountResult>;
  verifyAccount(accountId: string, req: VerifyAccountRequest): Promise<Account>;
  /** Needs backend contract: restart ownership confirmation for an account that is only Connected. */
  startAccountVerification(accountId: string): Promise<AccountVerification>;
  listAccounts(): Promise<Account[]>;
  getAccount(accountId: string): Promise<Account>;
  /** `refresh: true` asks the provider for a new observation instead of the last cached one. */
  getBalance(accountId: string, opts?: { refresh?: boolean }): Promise<Balance>;
  listAccountTransactions(accountId: string, cursor?: string): Promise<Page<AccountTransaction>>;
  disconnectAccount(accountId: string): Promise<void>;

  // Transfers
  createQuote(req: QuoteRequest): Promise<Quote>;
  /** Sends `Idempotency-Key`. Repeating a key returns the original transfer. */
  createTransfer(req: CreateTransferRequest, idempotencyKey: string): Promise<Transfer>;
  listTransfers(filter?: TransferFilter): Promise<Page<Transfer>>;
  getTransfer(id: string): Promise<Transfer>;
  /** Tells the server the customer is ready; the provider then sends its own prompt. */
  authorizeTransfer(id: string): Promise<Transfer>;
  cancelTransfer(id: string): Promise<Transfer>;
  disputeTransfer(id: string, req: DisputeRequest): Promise<Dispute>;

  // Needs backend contract
  listNotifications(): Promise<AppNotification[]>;
  markNotificationRead(id: string): Promise<void>;
  getNotificationSettings(): Promise<NotificationSettings>;
  updateNotificationSettings(settings: Partial<NotificationSettings>): Promise<NotificationSettings>;
  setAccountAlias(accountId: string, alias: string | null): Promise<Account>;
  setDefaultAccount(accountId: string): Promise<Account>;
  getConsent(accountId: string): Promise<Consent>;
  updateConsent(accountId: string, permissions: Permission[]): Promise<Consent>;
}
