import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Tokens and other secrets go here and nowhere else. Never AsyncStorage.
 * On web (used only for design previews) SecureStore is unavailable, so values live in memory.
 */

const memory = new Map<string, string>();
const useMemory = Platform.OS === 'web';

export const SECURE_KEYS = {
  accessToken: 'um.accessToken',
  refreshToken: 'um.refreshToken',
  passcodeHash: 'um.passcodeHash',
  deviceId: 'um.deviceId',
} as const;

export type SecureKey = (typeof SECURE_KEYS)[keyof typeof SECURE_KEYS];

export async function getSecure(key: SecureKey): Promise<string | null> {
  if (useMemory) return memory.get(key) ?? null;
  return SecureStore.getItemAsync(key);
}

export async function setSecure(key: SecureKey, value: string): Promise<void> {
  if (useMemory) {
    memory.set(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
}

export async function deleteSecure(key: SecureKey): Promise<void> {
  if (useMemory) {
    memory.delete(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
