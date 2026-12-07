import { useContext } from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

const DEFAULT_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * Safely reads SafeAreaInsetsContext without throwing when rendered
 * outside <SafeAreaProvider> (e.g., unit tests or detached roots).
 */
export function useSafeInsets() {
  return useContext(SafeAreaInsetsContext) || DEFAULT_INSETS;
}

/**
 * Returns a bottom padding value that clears Android gesture/3-button
 * navigation bars and iOS home indicators.
 */
export function useSafeBottomPadding(minPadding = 20, extra = 12) {
  const insets = useSafeInsets();
  const bottom = Number(insets?.bottom) || 0;
  return Math.max(bottom, minPadding) + extra;
}

export default useSafeBottomPadding;
