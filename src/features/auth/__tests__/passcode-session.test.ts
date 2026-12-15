import { secureTokenStore } from '@/api/tokenStore';
import { clearPasscode, isWeakPasscode, LOCKOUT_MS, MAX_ATTEMPTS, savePasscode, verifyPasscode } from '@/lib/passcode';

import { parseDob } from '../../kyc/hooks';
import { useSession } from '../session';

describe('Welipa passcode', () => {
  beforeEach(async () => {
    await clearPasscode();
  });

  it('rejects sequences and repeated digits', () => {
    expect(isWeakPasscode('111111')).toBe(true);
    expect(isWeakPasscode('123456')).toBe(true);
    expect(isWeakPasscode('654321')).toBe(true);
    expect(isWeakPasscode('147258')).toBe(false);
  });

  it('verifies the saved passcode and counts failures', async () => {
    await savePasscode('147258');
    expect(await verifyPasscode('147258')).toEqual({ ok: true });
    const wrong = await verifyPasscode('000001');
    expect(wrong).toEqual({ ok: false, remaining: MAX_ATTEMPTS - 1, lockedUntil: null });
  });

  it('locks after too many wrong attempts, even with the right code', async () => {
    await savePasscode('147258');
    const now = 1_000_000;
    let last;
    for (let i = 0; i < MAX_ATTEMPTS; i++) last = await verifyPasscode('999990', now);
    expect(last).toMatchObject({ ok: false, lockedUntil: now + LOCKOUT_MS });
    expect(await verifyPasscode('147258', now + 1000)).toMatchObject({ ok: false });
    expect(await verifyPasscode('147258', now + LOCKOUT_MS + 1)).toEqual({ ok: true });
  });
});

describe('session boot', () => {
  beforeEach(async () => {
    await secureTokenStore.clear();
    await clearPasscode();
  });

  it('is signed out without tokens', async () => {
    await useSession.getState().boot();
    expect(useSession.getState().status).toBe('signedOut');
  });

  it('asks for a passcode after sign-in, then locks on next launch', async () => {
    await useSession.getState().signedIn({ accessToken: 'a', refreshToken: 'r', accessTokenExpiresAt: new Date().toISOString() });
    expect(useSession.getState().status).toBe('needsPasscode');
    await useSession.getState().setPasscode('147258');
    useSession.getState().finishSetup();
    expect(useSession.getState().status).toBe('unlocked');
    await useSession.getState().boot();
    expect(useSession.getState().status).toBe('locked');
    expect((await useSession.getState().unlock('147258')).ok).toBe(true);
    expect(useSession.getState().status).toBe('unlocked');
  });

  it('signs out with a reason and clears tokens', async () => {
    await useSession.getState().signedIn({ accessToken: 'a', refreshToken: 'r', accessTokenExpiresAt: new Date().toISOString() });
    await useSession.getState().signOut('expired');
    expect(useSession.getState()).toMatchObject({ status: 'signedOut', signedOutReason: 'expired' });
    expect(await secureTokenStore.getAccessToken()).toBeNull();
  });
});

describe('parseDob', () => {
  const now = new Date('2026-12-15T00:00:00Z');
  it('accepts real dates for adults', () => {
    expect(parseDob('14/03/1992', now)).toBe('1992-03-14');
  });
  it('rejects impossible dates and minors', () => {
    expect(parseDob('31/02/1990', now)).toBeNull();
    expect(parseDob('01/01/2010', now)).toBeNull();
    expect(parseDob('1990-01-01', now)).toBeNull();
  });
});
