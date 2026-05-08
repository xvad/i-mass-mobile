export const Palette = {
  black: '#000000',
  violet: '#6B21A8',
  violetDark: '#4C1480',
  violetLight: '#9333EA',
  white: '#FFFFFF',
  gray100: '#F8F9FA',
  gray200: '#E9ECEF',
  gray300: '#DEE2E6',
  gray400: '#CED4DA',
  gray500: '#ADB5BD',
  gray600: '#6C757D',
  gray700: '#495057',
  gray800: '#343A40',
  gray900: '#212529',
  success: '#198754',
  danger: '#DC3545',
  warning: '#FFC107',
  info: '#0DCAF0',
};

export type ThemeMode = 'light' | 'dark';

export interface ThemeTokens {
  mode: ThemeMode;
  bg: string;
  bgElevated: string;
  surface: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  danger: string;
  success: string;
  warning: string;
}

export const lightTheme: ThemeTokens = {
  mode: 'light',
  bg: Palette.white,
  bgElevated: Palette.gray100,
  surface: Palette.white,
  border: Palette.gray300,
  text: Palette.gray900,
  textMuted: Palette.gray600,
  primary: Palette.violet,
  primaryText: Palette.white,
  danger: Palette.danger,
  success: Palette.success,
  warning: Palette.warning,
};

export const darkTheme: ThemeTokens = {
  mode: 'dark',
  bg: Palette.gray900,
  bgElevated: Palette.gray800,
  surface: '#1A1A1F',
  border: Palette.gray700,
  text: Palette.white,
  textMuted: Palette.gray400,
  primary: Palette.violetLight,
  primaryText: Palette.white,
  danger: Palette.danger,
  success: Palette.success,
  warning: Palette.warning,
};
