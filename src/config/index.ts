import Constants from 'expo-constants';

type Extra = {
  apiBaseUrl?: string;
  wsBaseUrl?: string;
  apiProfile?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

const FALLBACK_API = 'http://10.0.2.2:8000';
const FALLBACK_WS = 'ws://10.0.2.2:8000';

export const API_BASE_URL = (extra.apiBaseUrl || FALLBACK_API).replace(/\/+$/, '');
export const WS_BASE_URL = (extra.wsBaseUrl || FALLBACK_WS).replace(/\/+$/, '');
export const API_PROFILE = extra.apiProfile || 'fallback';

if (__DEV__) {
  console.log(`[i-mass] API_PROFILE=${API_PROFILE}`);
  console.log(`[i-mass] API_BASE_URL=${API_BASE_URL}`);
  console.log(`[i-mass] WS_BASE_URL=${WS_BASE_URL}`);
}

export const STORAGE_KEYS = {
  CLIENT_TOKEN: 'i_mass_client_token',
  HOST_TOKEN: 'i_mass_host_token',
  ROLE: 'i_mass_role',
  USER: 'i_mass_user',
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
