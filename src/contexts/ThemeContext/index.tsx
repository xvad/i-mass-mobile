import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import { storage } from '@/services/shared/storage';
import { STORAGE_KEYS } from '@/config';
import { darkTheme, lightTheme, ThemeMode, ThemeTokens } from '@/theme/colors';

interface ThemeContextValue {
  mode: ThemeMode;
  theme: ThemeTokens;
  toggle: () => void;
  setMode: (m: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(system === 'dark' ? 'dark' : 'light');

  useEffect(() => {
    storage.get(STORAGE_KEYS.THEME).then((stored) => {
      if (stored === 'dark' || stored === 'light') {
        setModeState(stored);
      }
    });
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      storage.get(STORAGE_KEYS.THEME).then((stored) => {
        if (stored !== 'dark' && stored !== 'light') {
          setModeState(colorScheme === 'dark' ? 'dark' : 'light');
        }
      });
    });
    return () => sub.remove();
  }, []);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    storage.set(STORAGE_KEYS.THEME, m);
  }, []);

  const toggle = useCallback(() => {
    setModeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      storage.set(STORAGE_KEYS.THEME, next);
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, theme: mode === 'dark' ? darkTheme : lightTheme, toggle, setMode }),
    [mode, toggle, setMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme debe usarse dentro de ThemeProvider');
  return ctx;
};
