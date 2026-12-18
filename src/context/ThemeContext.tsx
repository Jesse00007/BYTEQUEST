import React, { createContext, useContext, useState, useEffect } from 'react';
import { ThemeMode } from '../types';

interface ThemeContextType {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  cycleTheme: () => void;
}

const THEME_STORAGE_KEY = 'praxis_theme';

const THEME_META: Record<ThemeMode, { themeColor: string; statusStyle: string }> = {
  light: { themeColor: '#F7F5F0', statusStyle: 'default' },
  dark: { themeColor: '#14100E', statusStyle: 'black-translucent' },
  'easy-eye': { themeColor: '#EAE3D2', statusStyle: 'default' },
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'easy-eye') {
      return saved;
    }
  } catch {}
  return 'light';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.classList.remove('light', 'dark', 'easy-eye');
    root.classList.add(theme);

    const meta = THEME_META[theme];
    const metaThemeEl = document.querySelector('meta[name="theme-color"]');
    if (metaThemeEl) {
      metaThemeEl.setAttribute('content', meta.themeColor);
    }
    const metaAppleEl = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (metaAppleEl) {
      metaAppleEl.setAttribute('content', meta.statusStyle);
    }

    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {}
  }, [theme]);

  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode);
  };

  const cycleTheme = () => {
    setThemeState((prev) =>
      prev === 'light' ? 'dark' : prev === 'dark' ? 'easy-eye' : 'light'
    );
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, cycleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
};
