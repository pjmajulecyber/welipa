import { Decimal } from 'decimal.js';

import { mockControl } from '@/api/mock/control';
import { CardSchema, CardEnrollmentSchema } from '@/api/schemas';
import { tlv, withCrc } from '@/lib/qr/emv';
import { makeTestClient } from '@/test/mockApi';

const MIN = 60_000;

/** A clock the test can move forward. */
function clock(start = Date.parse('2026-12-16T09:00:00Z')) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

function keQr(till: string, opts: { amount?: string; reference?: string } = {}) {
  const body =
    tlv('00', '01') +
    tlv('01', opts.amount ? '12' : '11') +
    tlv('29', tlv('00', 'ke.welipa.demo') + tlv('01', till)) +
    tlv('52', '5912') +
    tlv('53', '404') +
    (opts.amount ? tlv('54', opts.amount) : '') +
    tlv('58', 'KE') +
    tlv('59', 'Kilele Pharmacy') +
    tlv('60', 'Nairobi') +
    (opts.reference ? tlv('62', tlv('05', opts.reference)) : '');
  return withCrc(body);
}

async function pay(api: Awaited<ReturnType<typeof makeTestClient>>['api'], req: Parameters<typeof api.createQuote>[0], key: string) {
  const q = await api.createQuote(req);
  const tr = await api.createTransfer({ quoteId: q.id }, key);
  return { q, tr: await api.authorizeTransfer(tr.id) };
}

describe('Kenyan demo customer', () => {
  it('signs in as a Kenyan customer with KES accounts and a KES wallet', async () => {
    const { api } = await makeTestClient({ market: 'KE' });
    const me = await api.getMe();
    expect(me.country).toBe('KE');
    const accounts = await api.listAccounts();
    expect(accounts.every((a) => a.currency === 'KES')).toBe(true);
    expect(accounts.map((a) => a.providerId)).toEqual(expect.arrayContaining(['mpesa-ke', 'kcb-ke']));
  });
});

describe('wallet', () => {
  it('reports available and pending separately; pending is never available', async () => {
    const c = clock();
    const { api } = await makeTestClient({ market: 'KE', now: c.now });
    const w = await api.getWallet();
    expect(w?.status).toBe('ACTIVE');
    expect(w?.issuer).toMatch(/Demo/);
    const kes = w?.balances.find((b) => b.currency === 'KES');
    // opening 5,000 + received 2,500 + top-up 10,000 + refund 340 − coffee 650 − withdrawal 1,025
    expect(kes?.available).toBe('16165');
    expect(kes?.pending).toBe('3000');

    // The pending top-up settles: it moves from pending to available.
    c.advance(3 * MIN);
    const after = (await api.getWallet())?.balances[0];
    expect(after?.available).toBe('19165');
    expect(after?.pending).toBe('0');
  });

  it('holds money while a wallet payment is in progress and refuses more than is available', async () => {
    const c = clock();
    const { api } = await makeTestClient({ market: 'KE', now: c.now });
    await expect(api.createQuote({ sourceKind: 'WALLET', sourceAccountId: 'wal-kes', destination: { type: 'WELIPA_USER', handle: 'WLP-K7Q2-4815' }, amount: '999999', currency: 'KES' })).rejects.toMatchObject({ code: 'LIMIT_EXCEEDED' });
    await expect(api.createQuote({ sourceKind: 'WALLET', sourceAccountId: 'wal-kes', destination: { type: 'WELIPA_USER', handle: 'WLP-K7Q2-4815' }, amount: '50000', currency: 'KES' })).rejects.toMatchObject({ code: 'INSUFFICIENT_FUNDS' });

    const { q, tr } = await pay(api, { sourceKind: 'WALLET', sourceAccountId: 'wal-kes', destination: { type: 'WELIPA_USER', handle: 'WLP-K7Q2-4815' }, amount: '1000', currency: 'KES' }, 'k-wal-1');
    expect(q.fee).toBe('0');
    expect(q.kind).toBe('TRANSFER');
    expect(q.destination.name).toBe('Wanjiru Kamau');
    expect(tr.authorization?.method).toBe('IN_APP');
    c.advance(1_500);
    expect((await api.getTransfer(tr.id)).status).toBe('PROCESSING');
    expect((await api.getWallet())?.balances[0]?.available).toBe('15165');
    c.advance(5_000);
    expect((await api.getTransfer(tr.id)).status).toBe('SUCCESSFUL');
    expect((await api.getWallet())?.balances[0]?.available).toBe('15165');
  });

  it('adds money from M-PESA as pending until the provider confirms', async () => {
    const c = clock();
    const { api } = await makeTestClient({ market: 'KE', now: c.now });
    c.advance(3 * MIN); // let the seeded pending top-up settle first
    const before = (await api.getWallet())?.balances[0];
    const { q, tr } = await pay(api, { sourceAccountId: 'acc-mpesa-ke', destination: { type: 'WALLET', currency: 'KES' }, amount: '2000', currency: 'KES' }, 'k-top-1');
    expect(q.kind).toBe('WALLET_TOP_UP');
    expect(q.feeLines[0]?.code).toBe('PROVIDER_FEE');
    expect(tr.authorization?.method).toBe('USSD_PUSH');
    c.advance(5_000);
    let w = (await api.getWallet())?.balances[0];
    expect(w?.available).toBe(before?.available);
    expect(w?.pending).toBe('2000');
    c.advance(10_000);
    w = (await api.getWallet())?.balances[0];
    expect(w?.available).toBe(new Decimal(before?.available ?? '0').plus(2000).toFixed(0));
    expect(w?.pending).toBe('0');
  });

  it('withdraws to an own account with a Welipa fee, and statements only include posted money', async () => {
    const c = clock();
    const { api } = await makeTestClient({ market: 'KE', now: c.now });
    const { q } = await pay(api, { sourceKind: 'WALLET', sourceAccountId: 'wal-kes', destination: { type: 'OWN_ACCOUNT', accountId: 'acc-mpesa-ke' }, amount: '500', currency: 'KES' }, 'k-wd-1');
    expect(q.kind).toBe('WALLET_WITHDRAWAL');
    expect(q.feeLines).toEqual([{ code: 'WELIPA_FEE', amount: '25' }]);
    const st = await api.createWalletStatement({ currency: 'KES', from: new Date(c.now() - 30 * 86_400_000).toISOString(), to: new Date(c.now() + MIN).toISOString() });
    expect(st.entries.every((e) => e.status === 'POSTED')).toBe(true);
    expect(st.entries.some((e) => e.amount === '3000')).toBe(false); // pending top-up excluded
    const limits = await api.getWalletLimits();
    expect(limits.limits.map((l) => l.period)).toEqual(['TRANSACTION', 'DAILY', 'MONTHLY', 'BALANCE']);
  });

  it('is absent (null) when the backend does not offer it', async () => {
    const { api, db } = await makeTestClient({ market: 'KE' });
    db.wallet = null;
    expect(await api.getWallet()).toBeNull();
  });
});

describe('merchants and QR', () => {
  it('offers only the sources this merchant accepts for this amount', async () => {
    const { api } = await makeTestClient({ market: 'KE' });
    const savanna = await api.getPaymentOptions('m-savanna', '500', 'KES');
    expect(savanna.options.map((o) => o.sourceId).sort()).toEqual(['acc-mpesa-ke', 'card-visa', 'wal-kes']);
    const njeri = await api.getPaymentOptions('m-mama-njeri', '500', 'KES');
    expect(njeri.options.map((o) => o.sourceId)).toEqual(['acc-mpesa-ke']);
    // Too much for the wallet: the wallet option disappears instead of failing later.
    const big = await api.getPaymentOptions('m-kilele', '100000', 'KES');
    expect(big.options.some((o) => o.sourceKind === 'WALLET')).toBe(false);
  });

  it('resolves a static KE-QR, checks its CRC, and pays with a card', async () => {
    const { api } = await makeTestClient({ market: 'KE' });
    const r = await api.resolveQr(keQr('512340'));
    expect(r).toMatchObject({ type: 'MERCHANT', format: 'KE_QR', dynamic: false, merchant: { name: 'Kilele Pharmacy', verified: true } });
    const damaged = keQr('512340').slice(0, -1) + '0';
    await expect(api.resolveQr(damaged)).rejects.toMatchObject({ code: 'VALIDATION' });
    await expect(api.resolveQr(keQr('000000'))).rejects.toMatchObject({ code: 'INVALID_DESTINATION' });
    if (r.type !== 'MERCHANT') throw new Error('expected merchant');
    const { q, tr } = await pay(api, { sourceKind: 'CARD', sourceAccountId: 'card-visa', destination: { type: 'MERCHANT', merchantId: r.merchant.id, qrId: r.qrId }, amount: '1200', currency: 'KES' }, 'k-card-1');
    expect(q.kind).toBe('MERCHANT_PAYMENT');
    expect(q.fee).toBe('0');
    expect(tr.authorization?.method).toBe('CARD_3DS');
  });

  it('binds a dynamic QR to its amount and reference', async () => {
    const { api } = await makeTestClient({ market: 'KE' });
    const r = await api.resolveQr(keQr('512340', { amount: '1250', reference: 'INV-2041' }));
    if (r.type !== 'MERCHANT') throw new Error('expected merchant');
    expect(r).toMatchObject({ dynamic: true, amount: '1250', reference: 'INV-2041' });
    const dest = { type: 'MERCHANT' as const, merchantId: r.merchant.id, qrId: r.qrId };
    await expect(api.createQuote({ sourceKind: 'WALLET', sourceAccountId: 'wal-kes', destination: dest, amount: '1000', currency: 'KES' })).rejects.toMatchObject({ code: 'VALIDATION' });
    const q = await api.createQuote({ sourceKind: 'WALLET', sourceAccountId: 'wal-kes', destination: dest, amount: '1250', currency: 'KES' });
    expect(q.destination.paymentReference).toBe('INV-2041');
  });

  it('resolves a personal Welipa QR without exposing a phone number', async () => {
    const { api } = await makeTestClient({ market: 'KE' });
    const r = await api.resolveQr('welipa://p/WLP-K7Q2-4815?a=300&c=KES');
    expect(r).toMatchObject({ type: 'PERSON', person: { name: 'Wanjiru Kamau' }, amount: '300' });
    if (r.type === 'PERSON') expect(r.person.maskedPhone).toMatch(/•••/);
    const mine = await api.getReceiveDetails();
    expect(mine.qrPayload).toBe(`welipa://p/${mine.welipaId}`);
    expect(mine.qrPayload).not.toMatch(/\+?254/);
    await expect(api.resolveQr(mine.qrPayload)).rejects.toMatchObject({ code: 'INVALID_DESTINATION' });
    const pr = await api.createPaymentRequest({ amount: '450', currency: 'KES', note: 'Taxi' });
    expect(pr.qrPayload).toContain('a=450');
    expect(pr.status).toBe('OPEN');
  });
});

describe('recipients', () => {
  it('finds Welipa users, remembers recent recipients and saves beneficiaries', async () => {
    const { api } = await makeTestClient({ market: 'KE' });
    await expect(api.lookupWelipaUser('+254733222444')).resolves.toMatchObject({ name: 'Otieno Odhiambo' });
    await expect(api.lookupWelipaUser('WLP-0000-0000')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await pay(api, { sourceAccountId: 'acc-mpesa-ke', destination: { type: 'RECIPIENT', providerId: 'airtel-ke', identifier: '+254750123456' }, amount: '300', currency: 'KES' }, 'k-rec-1');
    let list = await api.listBeneficiaries();
    const recent = list.find((b) => b.providerId === 'airtel-ke');
    expect(recent).toMatchObject({ saved: false, maskedIdentifier: '•••• 3456' });
    expect(JSON.stringify(list)).not.toContain('+254750123456');
    await api.saveBeneficiary({ destination: { type: 'BENEFICIARY', beneficiaryId: recent!.id }, name: 'Brother' });
    list = await api.listBeneficiaries();
    expect(list.find((b) => b.id === recent!.id)).toMatchObject({ saved: true, name: 'Brother' });
    // Paying a beneficiary uses its id; the app never needs the full number again.
    const q = await api.createQuote({ sourceAccountId: 'acc-mpesa-ke', destination: { type: 'BENEFICIARY', beneficiaryId: recent!.id }, amount: '200', currency: 'KES' });
    expect(q.destination.maskedIdentifier).toBe('•••• 3456');
  });
});

describe('cards', () => {
  it('adds a card only through the processor; the app never sees a card number', async () => {
    const { api } = await makeTestClient({ market: 'KE' });
    const e = await api.startCardEnrollment();
    expect(e.status).toBe('PENDING');
    expect(e.hostedUrl).toMatch(/^welipa-demo-processor:\/\//);
    await mockControl.completeCardEnrollment(e.id, 'mc-credit');
    const done = await api.getCardEnrollment(e.id);
    expect(done.status).toBe('COMPLETED');
    expect(done.card).toMatchObject({ brand: 'MASTERCARD', funding: 'CREDIT', last4: '4444' });
    const keys = [...Object.keys(CardSchema.shape), ...Object.keys(CardEnrollmentSchema.shape)].join(' ').toLowerCase();
    expect(keys).not.toMatch(/pan|cardnumber|cvv|cvc|pin/);

    const declined = await api.startCardEnrollment();
    await mockControl.completeCardEnrollment(declined.id, 'declined');
    expect((await api.getCardEnrollment(declined.id)).status).toBe('FAILED');

    const cards = await api.listCards();
    const mc = cards.find((c) => c.last4 === '4444' && c.id !== 'card-mc')!;
    await api.setDefaultCard(mc.id);
    expect((await api.listCards()).filter((c) => c.isDefault).map((c) => c.id)).toEqual([mc.id]);
    await api.removeCard(mc.id);
    expect((await api.listCards()).filter((c) => c.isDefault)).toHaveLength(1);
    const prefs = await api.updateCardPreferences({ preferredMerchantSource: 'CARD' });
    expect(prefs.preferredMerchantSource).toBe('CARD');
  });
});

describe('activity data', () => {
  it('lists received money and merchant payments with kind and direction', async () => {
    const { api } = await makeTestClient({ market: 'KE' });
    const received = await api.listTransfers({ direction: 'IN' });
    expect(received.items.map((t) => t.kind).sort()).toEqual(['RECEIVED', 'REFUND']);
    expect(received.items.every((t) => t.sender !== null)).toBe(true);
    const merchant = await api.listTransfers({ kind: 'MERCHANT_PAYMENT' });
    expect(merchant.items.map((t) => t.sourceKind).sort()).toEqual(['CARD', 'WALLET']);
  });

  it('keeps the Tanzanian demo data unchanged and defaults old transfers to ACCOUNT / TRANSFER / OUT', async () => {
    const { api } = await makeTestClient();
    const all = await api.listTransfers();
    expect(all.items.every((t) => t.sourceKind === 'ACCOUNT' && t.kind === 'TRANSFER' && t.direction === 'OUT')).toBe(true);
    expect((await api.getMe()).country).toBe('TZ');
  });
});
