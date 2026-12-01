import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../context/LanguageContext';
import {
  getGlobalOfflineState,
  setGlobalOfflineState,
  subscribeToOfflineState,
} from '../utils/networkError';

/**
 * Global non-intrusive banner shown whenever API calls detect the device is offline.
 * Dismisses automatically on the next successful network request or when tapped.
 */
const OfflineNoticeBanner = () => {
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const [isOffline, setIsOffline] = useState(getGlobalOfflineState());

  useEffect(() => {
    const unsubscribe = subscribeToOfflineState(nextOffline => {
      setIsOffline(nextOffline);
    });
    return unsubscribe;
  }, []);

  if (!isOffline) return null;

  const isTagalog = String(language || 'en').toLowerCase().startsWith('fil');

  return (
    <View
      style={[
        styles.wrapper,
        { top: Math.max(insets.top, 8) + 6 },
      ]}
      pointerEvents="box-none"
    >
      <View style={styles.banner}>
        <Icon name="wifi-off" size={16} color="#FFFFFF" />
        <Text style={styles.text} numberOfLines={2}>
          {isTagalog
            ? 'Offline ka ngayon. Suriin ang iyong internet connection.'
            : 'You appear to be offline. Check your internet connection.'}
        </Text>
        <TouchableOpacity
          onPress={() => setGlobalOfflineState(false)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.dismissBtn}
        >
          <Icon name="close" size={15} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  banner: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#1E1B24',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.45)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 8,
  },
  text: {
    flex: 1,
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12.5,
    lineHeight: 17,
    color: '#FFFFFF',
  },
  dismissBtn: {
    padding: 4,
  },
});

export default OfflineNoticeBanner;
