import { screen } from '@testing-library/react-native';

import { renderWithProviders } from '@/test/render';
import { makeTestClient } from '@/test/mockApi';

import { canSend, capabilityGap } from '../capabilities';
import { CapabilityList } from '../components/CapabilityList';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

describe('connect and verify an account', () => {
  it('connects at CONNECTED, then a correct code verifies and enables sending', async () => {
    const { api } = await makeTestClient();
    const res = await api.connectAccount({
      providerId: 'crdb-tz',
      connectionMethodId: 'crdb-otp',
      fields: { accountNumber: '0150123456789' },
      permissions: ['VIEW_ACCOUNT_DETAILS', 'VIEW_BALANCE', 'INITIATE_PAYMENTS'],
      consentAccepted: true,
    });
    expect(res.account.accessLevel).toBe('CONNECTED');
    expect(res.account.maskedIdentifier).toBe('•••• 6789');
    expect(canSend(res.account)).toBe(false);
    expect(capabilityGap(res.account, 'BALANCE_INQUIRY')).toBe('NEEDS_VERIFICATION');

    await expect(api.verifyAccount(res.account.id, { verificationId: res.verification.verificationId, code: '000000' })).rejects.toMatchObject({ code: 'INVALID_OTP' });
    const verified = await api.verifyAccount(res.account.id, { verificationId: res.verification.verificationId, code: '123456' });
    expect(verified.accessLevel).toBe('TRANSACTION_ENABLED');
    expect(canSend(verified)).toBe(true);
    // History was not granted, so it stays off.
    expect(capabilityGap(verified, 'TRANSACTION_HISTORY')).toBe('NEEDS_PERMISSION');
  });

  it('can start a fresh ownership check for a CONNECTED account and refuses a verified one', async () => {
    const { api } = await makeTestClient();
    const v = await api.startAccountVerification('acc-nmb');
    expect(v.codeLength).toBe(6);
    await expect(api.startAccountVerification('acc-mpesa')).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('withdrawing the payment permission removes sending; granting it back restores it', async () => {
    const { api } = await makeTestClient();
    await api.updateConsent('acc-mpesa', ['VIEW_BALANCE', 'VIEW_TRANSACTIONS']);
    let a = await api.getAccount('acc-mpesa');
    expect(a.accessLevel).toBe('VERIFIED');
    expect(canSend(a)).toBe(false);
    expect(a.permissions).toContain('VIEW_ACCOUNT_DETAILS');
    await api.updateConsent('acc-mpesa', ['VIEW_BALANCE', 'VIEW_TRANSACTIONS', 'INITIATE_PAYMENTS']);
    a = await api.getAccount('acc-mpesa');
    expect(canSend(a)).toBe(true);
  });

  it('disconnecting removes the account and moves the default', async () => {
    const { api } = await makeTestClient();
    await api.disconnectAccount('acc-mpesa');
    const list = await api.listAccounts();
    expect(list.find((x) => x.id === 'acc-mpesa')).toBeUndefined();
    expect(list.filter((x) => x.isDefault)).toHaveLength(1);
  });
});

describe('CapabilityList', () => {
  it('explains every missing capability in one line instead of hiding it', async () => {
    const { api } = await makeTestClient();
    const airtel = await api.getAccount('acc-airtel');
    const providers = await api.listProviders();
    const caps = await api.getProviderCapabilities('airtel-tz');
    await renderWithProviders(<CapabilityList account={airtel} provider={providers.find((p) => p.id === 'airtel-tz')} providerCaps={caps} />, api);
    expect(screen.getByText('See the balance')).toBeTruthy();
    expect(screen.getAllByText(/doesn.t offer this to apps yet/).length).toBeGreaterThan(0);
  });
});
