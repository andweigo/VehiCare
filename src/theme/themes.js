import { BRAND, BRAND_SECONDARY, BRAND_SOFT, darkColors, lightColors } from './colors';

export const themes = {
  dark: {
    name: 'dark',
    ...darkColors,
    accent: BRAND,
    accentSecondary: BRAND_SECONDARY,
    accentSoft: BRAND_SOFT,
    iconInactive: '#8E8E98',
    statusBadgeBackground: 'rgba(200, 245, 80, 0.12)',
    statusBadgeText: '#C8F550',
  },
  light: {
    name: 'light',
    ...lightColors,
    accent: BRAND,
    accentSecondary: BRAND_SECONDARY,
    accentSoft: BRAND_SOFT,
    iconInactive: '#6B7280',
    statusBadgeBackground: '#FEE4DA',
    statusBadgeText: '#C2410C',
  },
};
