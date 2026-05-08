import Constants from 'expo-constants';

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string>;

export const API_BASE_URL = extra.apiBaseUrl || 'http://10.0.2.2:8000';
export const WS_BASE_URL = extra.wsBaseUrl || 'ws://10.0.2.2:8000';

export const STORAGE_KEYS = {
  CLIENT_TOKEN: 'i_mass_client_token',
  HOST_TOKEN: 'i_mass_host_token',
  ROLE: 'i_mass_role',
  THEME: 'i_mass_theme',
  EXPO_PUSH_TOKEN: 'i_mass_expo_push_token',
} as const;

export type Role = 'client' | 'host';

export const normalizeRole = (raw: string | undefined | null): Role | null => {
  const v = (raw || '').toLowerCase();
  if (v === 'host') return 'host';
  if (v === 'client') return 'client';
  return null;
};
