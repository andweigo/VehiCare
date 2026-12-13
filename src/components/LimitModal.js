import React, { useMemo } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useAuth } from '../context/AuthContext';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import RevMascot from './RevMascot';

const LimitModal = ({
  visible,
  onPrimaryPress,
  onSecondaryPress,
  onClose,
  vehicleCount = 1,
}) => {
  const { user } = useAuth();
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);

  const planInfo = useMemo(() => {
    const subscription = user?.subscription_plan || 'free';
    const isPremium = subscription === 'premium';
    const vehicleLimit = user?.vehicle_limit ?? (isPremium ? 5 : 1);
    const currentUsage = vehicleCount || 1;
    const percentageUsed = Math.min(
      100,
      Math.round((currentUsage / vehicleLimit) * 100),
    );
    return { isPremium, vehicleLimit, currentUsage, percentageUsed };
  }, [user, vehicleCount]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: isDark ? '#141419' : '#FFFFFF',
              borderTopColor: theme.border,
              paddingBottom: safeBottomPadding,
            },
          ]}
        >
          <SafeAreaView style={styles.content}>
            <View
              style={[
                styles.handle,
                {
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.16)'
                    : 'rgba(16,16,20,0.14)',
                },
              ]}
            />

            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: theme.subtleFill }]}
              activeOpacity={0.8}
              onPress={onClose}
            >
              <MaterialIcons name="close" size={18} color={theme.textSecondary} />
            </TouchableOpacity>

            <RevMascot pose="wrench" size={76} style={{ marginBottom: 12 }} />

            <Text style={[styles.eyebrow, { color: BRAND }]}>GARAGE CAPACITY</Text>
            <Text style={[styles.title, { color: theme.text }]}>
              Vehicle limit reached
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {planInfo.isPremium
                ? `You've used all ${planInfo.vehicleLimit} Premium garage slots.`
                : !user
                ? 'Guests can add 1 vehicle. Create a free account to save it, then upgrade to Premium for up to 5 vehicles.'
                : 'Free accounts manage 1 vehicle. Upgrade to Premium for up to 5 vehicles.'}
            </Text>

            <View
              style={[
                styles.capacityRow,
                {
                  borderTopColor: theme.border,
                  borderBottomColor: theme.border,
                },
              ]}
            >
              <View style={styles.capacityHeader}>
                <Text style={[styles.capacityPlan, { color: theme.text }]}>
                  {planInfo.isPremium ? 'Premium garage' : 'Free garage'}
                </Text>
                <Text style={[styles.capacityCount, { color: theme.text }]}>
                  {planInfo.currentUsage} / {planInfo.vehicleLimit}
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: theme.subtleFill }]}>
                <View
                  style={[
                    styles.fill,
                    { width: `${planInfo.percentageUsed}%`, backgroundColor: BRAND },
                  ]}
                />
              </View>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: BRAND }]}
              activeOpacity={0.86}
              onPress={onPrimaryPress}
            >
              <Text style={styles.primaryBtnText}>
                {planInfo.isPremium ? 'Got it' : !user ? 'Create free account' : 'Upgrade to Premium'}
              </Text>
            </TouchableOpacity>

            {!planInfo.isPremium && (
              <TouchableOpacity
                style={styles.secondaryBtn}
                activeOpacity={0.75}
                onPress={onSecondaryPress || onClose}
              >
                <Text style={[styles.secondaryText, { color: theme.muted }]}>
                  Maybe later
                </Text>
              </TouchableOpacity>
            )}
          </SafeAreaView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 24,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    marginBottom: 14,
  },
  closeBtn: {
    position: 'absolute',
    top: 16,
    right: 20,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.2,
    marginBottom: 5,
  },
  title: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 22,
    letterSpacing: -0.5,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 310,
    marginBottom: 20,
  },
  capacityRow: {
    width: '100%',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
    marginBottom: 22,
  },
  capacityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  capacityPlan: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  capacityCount: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14,
  },
  track: {
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  primaryBtn: {
    width: '100%',
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  primaryBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
    color: STUDIO_INK_DARK,
  },
  secondaryBtn: {
    paddingVertical: 10,
  },
  secondaryText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13.5,
  },
});

export default LimitModal;
