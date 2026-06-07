import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Role, STORAGE_KEYS } from '@/config';
import { storage } from '@/services/shared/storage';
import { setAuthToken } from '@/services/shared/api';
import { AuthService } from '@/services/shared/auth.service';
import { User } from '@/models';

interface AuthContextValue {
  bootstrapped: boolean;
  user: User | null;
  token: string | null;
  role: Role | null;
  signIn: (token: string, user: User, role: Role) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [bootstrapped, setBootstrapped] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);

  const applyToken = useCallback((t: string | null) => {
    setToken(t);
    setAuthToken(t);
  }, []);

  const applyUser = useCallback(async (u: User | null) => {
    setUser(u);
    if (u) await storage.set(STORAGE_KEYS.USER, JSON.stringify(u));
    else await storage.remove(STORAGE_KEYS.USER);
  }, []);

  const restore = useCallback(async () => {
    const storedRole = (await storage.get(STORAGE_KEYS.ROLE)) as Role | null;
    if (!storedRole) {
      setBootstrapped(true);
      return;
    }
    const key = storedRole === 'host' ? STORAGE_KEYS.HOST_TOKEN : STORAGE_KEYS.CLIENT_TOKEN;
    const stored = await storage.get(key);
    if (!stored) {
      setBootstrapped(true);
      return;
    }
    applyToken(stored);
    setRole(storedRole);

    // Mostramos de inmediato el último usuario conocido (cacheado) para que la
    // UI no quede vacía si arrancamos sin conexión. Luego lo refrescamos.
    const cachedUser = await storage.get(STORAGE_KEYS.USER);
    if (cachedUser) {
      try {
        setUser(JSON.parse(cachedUser) as User);
      } catch {
        // cache corrupto: lo ignoramos
      }
    }

    const me = await AuthService.me();
    if (me.ok) {
      await applyUser(me.data);
    } else if (me.status === 401 || me.status === 403) {
      // Solo cerramos sesión si el servidor confirma que el token ya no es
      // válido (revocado / cuenta deshabilitada). Ante errores de red,
      // timeout o 5xx (status 0 o >= 500) mantenemos la sesión: el token DRF
      // no expira, así que seguimos logueados y reintentamos más tarde.
      applyToken(null);
      setRole(null);
      await applyUser(null);
      await storage.remove(key);
      await storage.remove(STORAGE_KEYS.ROLE);
    }
    setBootstrapped(true);
  }, [applyToken, applyUser]);

  useEffect(() => {
    restore();
  }, [restore]);

  const signIn = useCallback<AuthContextValue['signIn']>(
    async (newToken, newUser, newRole) => {
      const key = newRole === 'host' ? STORAGE_KEYS.HOST_TOKEN : STORAGE_KEYS.CLIENT_TOKEN;
      await storage.set(key, newToken);
      await storage.set(STORAGE_KEYS.ROLE, newRole);
      applyToken(newToken);
      await applyUser(newUser);
      setRole(newRole);
    },
    [applyToken, applyUser]
  );

  const signOut = useCallback<AuthContextValue['signOut']>(async () => {
    await AuthService.logout().catch(() => undefined);
    await storage.remove(STORAGE_KEYS.CLIENT_TOKEN);
    await storage.remove(STORAGE_KEYS.HOST_TOKEN);
    await storage.remove(STORAGE_KEYS.ROLE);
    applyToken(null);
    await applyUser(null);
    setRole(null);
  }, [applyToken, applyUser]);

  const refresh = useCallback<AuthContextValue['refresh']>(async () => {
    const me = await AuthService.me();
    if (me.ok) await applyUser(me.data);
  }, [applyUser]);

  const value = useMemo(
    () => ({ bootstrapped, user, token, role, signIn, signOut, refresh }),
    [bootstrapped, user, token, role, signIn, signOut, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
};
