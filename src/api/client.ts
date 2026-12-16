import type {
  Account,
  AccountTransaction,
  AccountVerification,
  AppNotification,
  AuthResult,
  Beneficiary,
  Card,
  CardEnrollment,
  CardPreferences,
  Destination,
  MerchantDetails,
  PaymentOptions,
  PayoutAccounts,
  SpendingSummary,
  SourceOptions,
  PaymentRequest,
  PaymentRequestInput,
  ReceiveDetails,
  ResolvedQr,
  SaveBeneficiaryRequest,
  StatementRequest,
  Wallet,
  WalletEntry,
  WalletLimits,
  WalletStatement,
  WelipaUser,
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

  // Welipa Wallet (needs backend contract). Figures come from the backend and the licensed issuer only.
  /** Null when the wallet isn't offered to this customer (404). */
  getWallet(): Promise<Wallet | null>;
  listWalletEntries(currency: string, cursor?: string): Promise<Page<WalletEntry>>;
  getWalletLimits(): Promise<WalletLimits>;
  createWalletStatement(req: StatementRequest): Promise<WalletStatement>;

  // Recipients and receiving (needs backend contract)
  /** Finds a Welipa customer by Welipa ID or E.164 phone. NOT_FOUND if none. */
  lookupWelipaUser(handle: string): Promise<WelipaUser>;
  /** Saved and recent recipients, most used first. */
  listBeneficiaries(): Promise<Beneficiary[]>;
  saveBeneficiary(req: SaveBeneficiaryRequest): Promise<Beneficiary>;
  deleteBeneficiary(id: string): Promise<void>;
  getReceiveDetails(): Promise<ReceiveDetails>;
  createPaymentRequest(req: PaymentRequestInput): Promise<PaymentRequest>;

  // QR and merchants (needs backend contract)
  /** Verifies a scanned code and returns who would be paid. Errors: INVALID_DESTINATION (unknown / invalid), QUOTE_EXPIRED (dynamic code expired). */
  resolveQr(payload: string): Promise<ResolvedQr>;
  /** Finds a participating merchant by till / merchant number. NOT_FOUND if none. */
  findMerchantByTill(till: string): Promise<MerchantDetails>;
  /** Only the sources this customer can use for this merchant and amount. */
  getPaymentOptions(merchantId: string, amount: string, currency: string): Promise<PaymentOptions>;

  /** Sources that can pay this destination at all (amount checks happen at quote). Used for wallet top-ups. */
  getSourceOptions(destination: Destination): Promise<SourceOptions>;
  /** Own accounts the wallet can withdraw to in this currency. */
  getWalletPayoutAccounts(currency: string): Promise<PayoutAccounts>;

  /** Successful outgoing payments since `from`, totalled per currency by the backend. */
  getSpendingSummary(from: string): Promise<SpendingSummary>;

  // Cards (needs backend contract + card processor). The app never handles card numbers or CVV.
  listCards(): Promise<Card[]>;
  /** Starts the processor's hosted card form. */
  startCardEnrollment(): Promise<CardEnrollment>;
  getCardEnrollment(id: string): Promise<CardEnrollment>;
  setDefaultCard(id: string): Promise<Card>;
  removeCard(id: string): Promise<void>;
  getCardPreferences(): Promise<CardPreferences>;
  updateCardPreferences(prefs: Partial<CardPreferences>): Promise<CardPreferences>;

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
