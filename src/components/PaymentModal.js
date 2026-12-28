import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  NativeModules,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import useCustomModal from '../hooks/useCustomModal';
import {
  BRAND,
  STUDIO_INK_DARK,
  STUDIO_LIME,
  STUDIO_PAPER,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import CustomModal from './CustomModal';
import SlideCommit from './SlideCommit';
import { planLimit, useAIUsage } from '../context/AIUsageContext';

const QR_IMAGE = require('../assets/qr.jpg');
const DEFAULT_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

const PaymentModal = ({
  visible,
  onClose,
  selectedCycle = 'monthly',
  planName = 'VehiCare Premium',
  onConfirmPayment,
  isSubmitting = false,
  userEmail = '',
  userName = '',
}) => {
  const { usage: liveUsage } = useAIUsage();
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const insets = useContext(SafeAreaInsetsContext) || DEFAULT_INSETS;
  const { modalState, showModal } = useCustomModal();

  const [paymentMethod, setPaymentMethod] = useState('card');

  // Card Form Fields
  const [cardholderName, setCardholderName] = useState(userName || '');
  const [cardNumber, setCardNumber] = useState('1234 1234 1234 1234');
  const [expiryDate, setExpiryDate] = useState('12/30');
  const [cvc, setCvc] = useState('135');

  // GCash Reference Number
  const [gcashRefNumber, setGcashRefNumber] = useState('');
  const [copiedAccount, setCopiedAccount] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    if (visible) {
      setCardholderName(userName || '');
      setGcashRefNumber('');
      setCopiedAccount(false);
    }
  }, [visible, userName]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const sheetBg = isDark ? '#141419' : '#FFFFFF';
  const inputBg = isDark ? '#1E1E25' : '#F3F4F6';
  const activeTabBg = isDark ? STUDIO_PAPER : STUDIO_INK_DARK;
  const activeTabText = isDark ? STUDIO_INK_DARK : '#FFFFFF';

  const handleAutoFillDemo = () => {
    const demoRef = `DEMO-${Date.now().toString().slice(-6)}`;
    setGcashRefNumber(demoRef);
  };

  const priceFormatted = useMemo(() => {
    return selectedCycle === 'yearly' ? '₱1,490.00' : '₱149.00';
  }, [selectedCycle]);

  const cycleText = useMemo(() => {
    return selectedCycle === 'yearly' ? 'Yearly' : 'Monthly';
  }, [selectedCycle]);

  const cyclePriceSub = useMemo(() => {
    return selectedCycle === 'yearly' ? '₱1,490.00 / yr' : '₱149.00 / mo';
  }, [selectedCycle]);

  const handleCopyAccount = async () => {
    const accountNumber = '09000000000';
    try {
      if (typeof NativeModules?.VehiCareBadge?.copyToClipboard === 'function') {
        await NativeModules.VehiCareBadge.copyToClipboard(accountNumber);
      } else if (typeof NativeModules?.RNCClipboard?.setString === 'function') {
        NativeModules.RNCClipboard.setString(accountNumber);
      } else if (typeof NativeModules?.Clipboard?.setString === 'function') {
        NativeModules.Clipboard.setString(accountNumber);
      } else if (typeof global?.navigator?.clipboard?.writeText === 'function') {
        await global.navigator.clipboard.writeText(accountNumber);
      }
    } catch (_) {}

    setCopiedAccount(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedAccount(false), 2000);
  };

  const handlePayPress = () => {
    if (paymentMethod === 'gcash' && !gcashRefNumber.trim()) {
      showModal({
        title: 'Reference Number Required',
        message:
          'Please enter your GCash reference number to complete payment verification.',
        type: 'warning',
        primaryLabel: 'Got it',
      });
      return Promise.reject(new Error('Reference number required'));
    }

    if (onConfirmPayment) {
      return Promise.resolve(
        onConfirmPayment({
          paymentMethod,
          cardholderName,
          referenceNumber: paymentMethod === 'gcash' ? gcashRefNumber.trim() : null,
        }),
      );
    }
    return Promise.resolve();
  };

  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => !isSubmitting && onClose && onClose()}
      >
        <View
          style={[
            styles.modalOverlay,
            { backgroundColor: theme.modalOverlay || 'rgba(0, 0, 0, 0.72)' },
          ]}
        >
          <Pressable
            style={styles.backdrop}
            onPress={() => !isSubmitting && onClose && onClose()}
          />

          <KeyboardAvoidingView
            style={styles.keyboardAvoidingView}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            pointerEvents="box-none"
          >
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: sheetBg,
                borderTopColor: theme.border,
              },
            ]}
          >
            <View
              style={[
                styles.grabber,
                {
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.18)'
                    : 'rgba(16,16,20,0.14)',
                },
              ]}
            />

            {/* Header */}
            <View style={[styles.topHeader, { borderBottomColor: theme.border }]}>
              <View style={styles.headerTitleWrap}>
                <Text style={[styles.eyebrow, { color: BRAND }]}>CHECKOUT</Text>
                <Text style={[styles.modalHeaderTitle, { color: theme.text }]}>
                  {planName}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.75}
                disabled={isSubmitting}
                onPress={onClose}
                style={[styles.closeCircle, { backgroundColor: inputBg }]}
              >
                <Icon name="close" size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.scrollView}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollBody}
              keyboardShouldPersistTaps="handled"
            >
              {/* Plan Summary — open hairline layout */}
              <View style={[styles.planBlock, { borderBottomColor: theme.border }]}>
                <View style={styles.planSummaryHeader}>
                  <View>
                    <Text style={[styles.planTitleText, { color: theme.text }]}>
                      {cycleText} Plan
                    </Text>
                    {userEmail ? (
                      <Text
                        style={[styles.planCycleSubtext, { color: theme.textSecondary }]}
                        numberOfLines={1}
                      >
                        {userEmail}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[styles.planPriceMainText, { color: BRAND }]}>
                    {cyclePriceSub}
                  </Text>
                </View>

                <View style={styles.planFeaturesList}>
                  {[
                    'Up to 5 vehicle profiles',
                    `${planLimit(liveUsage, 'premium')} Revy consultations / month`,
                    'Photo, video & audio diagnostics',
                    'Smart maintenance tracking',
                  ].map(feat => (
                    <View key={feat} style={styles.featureItemRow}>
                      <Icon name="check" size={14} color={BRAND} style={styles.checkIcon} />
                      <Text style={[styles.featureItemText, { color: theme.textSecondary }]}>
                        {feat}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Segmented Paper Payment Method Switch */}
              <View style={styles.methodSection}>
                <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
                  PAYMENT METHOD
                </Text>
                <View style={[styles.segmentWrap, { backgroundColor: inputBg }]}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setPaymentMethod('card')}
                    style={[
                      styles.segmentBtn,
                      paymentMethod === 'card' && { backgroundColor: activeTabBg },
                    ]}
                  >
                    <Icon
                      name="credit-card"
                      size={17}
                      color={
                        paymentMethod === 'card' ? activeTabText : theme.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.segmentText,
                        {
                          color:
                            paymentMethod === 'card' ? activeTabText : theme.text,
                        },
                      ]}
                    >
                      Card
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setPaymentMethod('gcash')}
                    style={[
                      styles.segmentBtn,
                      paymentMethod === 'gcash' && { backgroundColor: activeTabBg },
                    ]}
                  >
                    <Icon
                      name="account-balance-wallet"
                      size={17}
                      color={
                        paymentMethod === 'gcash' ? activeTabText : theme.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.segmentText,
                        {
                          color:
                            paymentMethod === 'gcash' ? activeTabText : theme.text,
                        },
                      ]}
                    >
                      GCash
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Payment Fields */}
              {paymentMethod === 'card' ? (
                <View style={styles.fieldsContainer}>
                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                      CARDHOLDER NAME
                    </Text>
                    <TextInput
                      style={[styles.textInput, { backgroundColor: inputBg, color: theme.text }]}
                      value={cardholderName}
                      onChangeText={setCardholderName}
                      placeholder="Full name on card"
                      placeholderTextColor={theme.textSecondary}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                      CARD NUMBER
                    </Text>
                    <TextInput
                      style={[styles.textInput, { backgroundColor: inputBg, color: theme.text }]}
                      value={cardNumber}
                      onChangeText={setCardNumber}
                      keyboardType="number-pad"
                      placeholder="1234 1234 1234 1234"
                      placeholderTextColor={theme.textSecondary}
                    />
                  </View>

                  <View style={styles.fieldRow}>
                    <View style={[styles.fieldGroup, styles.halfLeft]}>
                      <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                        EXPIRATION
                      </Text>
                      <TextInput
                        style={[styles.textInput, { backgroundColor: inputBg, color: theme.text }]}
                        value={expiryDate}
                        onChangeText={setExpiryDate}
                        placeholder="MM/YY"
                        placeholderTextColor={theme.textSecondary}
                      />
                    </View>

                    <View style={[styles.fieldGroup, styles.halfRight]}>
                      <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                        CVV
                      </Text>
                      <TextInput
                        style={[styles.textInput, { backgroundColor: inputBg, color: theme.text }]}
                        value={cvc}
                        onChangeText={setCvc}
                        keyboardType="number-pad"
                        placeholder="123"
                        placeholderTextColor={theme.textSecondary}
                      />
                    </View>
                  </View>
                </View>
              ) : (
                <View style={styles.fieldsContainer}>
                  <Text style={[styles.gcashSubtitle, { color: theme.textSecondary }]}>
                    Demo only. Please don't send real money. {priceFormatted} is the sample price.
                  </Text>

                  {/* QR Container */}
                  <View style={[styles.qrSurface, { backgroundColor: inputBg }]}>
                    <View style={styles.qrInnerBox}>
                      <Image
                        source={QR_IMAGE}
                        style={styles.qrImage}
                        resizeMode="contain"
                      />
                    </View>
                  </View>

                  {/* Account Row */}
                  <View style={[styles.accountRow, { borderBottomColor: theme.border }]}>
                    <View>
                      <Text style={[styles.fieldLabel, { color: theme.textSecondary, marginBottom: 2 }]}>
                        GCASH ACCOUNT
                      </Text>
                      <Text style={[styles.accountName, { color: theme.text }]}>
                        VehiCare Demo · 0900 000 0000
                      </Text>
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={handleCopyAccount}
                      style={[
                        styles.copyPill,
                        { backgroundColor: copiedAccount ? activeTabBg : inputBg },
                      ]}
                    >
                      <Icon
                        name={copiedAccount ? 'check' : 'content-copy'}
                        size={14}
                        color={copiedAccount ? activeTabText : theme.text}
                      />
                      <Text
                        style={[
                          styles.copyPillText,
                          { color: copiedAccount ? activeTabText : theme.text },
                        ]}
                      >
                        {copiedAccount ? 'Copied' : 'Copy'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Reference Input */}
                  <View style={styles.fieldGroup}>
                    <View style={styles.refHeaderRow}>
                      <Text style={[styles.fieldLabel, { color: theme.textSecondary, marginBottom: 0 }]}>
                        GCASH REFERENCE NUMBER
                      </Text>
                      <TouchableOpacity activeOpacity={0.7} onPress={handleAutoFillDemo}>
                        <Text style={[styles.demoRefLink, { color: BRAND }]}>
                          Fill Demo Ref
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <TextInput
                      style={[styles.textInput, { backgroundColor: inputBg, color: theme.text }]}
                      value={gcashRefNumber}
                      onChangeText={setGcashRefNumber}
                      placeholder="e.g. 1002 4587 9921"
                      placeholderTextColor={theme.textSecondary}
                      autoCapitalize="characters"
                    />
                  </View>

                  <View style={[styles.noticeStrip, { backgroundColor: inputBg }]}>
                    <Icon name="info-outline" size={15} color={BRAND} style={styles.noticeIcon} />
                    <Text style={[styles.noticeText, { color: theme.textSecondary }]}>
                      Verification may be required before Premium access is activated.
                    </Text>
                  </View>
                </View>
              )}

              {/* Order Summary */}
              <View style={[styles.summaryBox, { borderTopColor: theme.border }]}>
                <View style={styles.summaryRow}>
                  <Text style={[styles.summaryLineTitle, { color: theme.textSecondary }]}>
                    {planName} — {cycleText}
                  </Text>
                  <Text style={[styles.summaryLinePrice, { color: theme.text }]}>
                    {priceFormatted}
                  </Text>
                </View>

                <View style={styles.totalDueRow}>
                  <Text style={[styles.totalDueLabel, { color: theme.text }]}>
                    Total due today
                  </Text>
                  <Text style={[styles.totalDueValue, { color: BRAND }]}>
                    {priceFormatted}
                  </Text>
                </View>
              </View>
            </ScrollView>

            {/* Pinned bottom Slide to Pay footer — never clipped off bottom */}
            <View
              style={[
                styles.footerAction,
                {
                  borderTopColor: theme.border,
                  paddingBottom: Math.max(insets?.bottom || 0, 16) + 8,
                },
              ]}
            >
              <SlideCommit
                key={`${visible ? 'open' : 'closed'}-${paymentMethod}-${selectedCycle}`}
                label={
                  paymentMethod === 'gcash'
                    ? 'Slide to submit payment'
                    : `Slide to pay ${priceFormatted}`
                }
                doneLabel={paymentMethod === 'gcash' ? 'Submitted' : 'Paid'}
                errorLabel="Payment failed"
                onConfirm={handlePayPress}
                trackColor={isDark ? '#26262E' : '#E5E7EB'}
                handleColor={BRAND}
                successColor={isDark ? STUDIO_LIME : '#16A34A'}
                dangerColor="#EF4444"
                height={56}
                radius={28}
                disabled={isSubmitting}
                style={{ width: '100%' }}
              />

              <Text style={[styles.demoNoteText, { color: theme.textSecondary }]}>
                Demo checkout · No real charge will be made
              </Text>
            </View>
          </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
      <CustomModal {...modalState} />
    </>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  keyboardAvoidingView: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    maxHeight: '88%',
    paddingTop: 10,
    paddingHorizontal: 20,
    paddingBottom: 0,
  },
  footerAction: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitleWrap: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.5,
    fontFamily: 'Inter_18pt-Bold',
    marginBottom: 2,
  },
  modalHeaderTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 20,
    letterSpacing: -0.3,
  },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingTop: 16,
    paddingBottom: 24,
  },
  scrollView: {
    flexShrink: 1,
  },
  planBlock: {
    paddingBottom: 16,
    marginBottom: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  planSummaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  planTitleText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 16,
  },
  planCycleSubtext: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  planPriceMainText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 16,
  },
  planFeaturesList: {
    gap: 6,
  },
  featureItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkIcon: {
    marginRight: 8,
  },
  featureItemText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
  },
  methodSection: {
    marginBottom: 18,
  },
  sectionEyebrow: {
    fontSize: 10,
    letterSpacing: 1.4,
    fontFamily: 'Inter_18pt-SemiBold',
    marginBottom: 8,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 999,
    gap: 7,
  },
  segmentText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  fieldsContainer: {
    marginBottom: 16,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  fieldRow: {
    flexDirection: 'row',
  },
  halfLeft: {
    flex: 1,
    marginRight: 6,
  },
  halfRight: {
    flex: 1,
    marginLeft: 6,
  },
  fieldLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  textInput: {
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 14,
    fontFamily: 'Inter_18pt-Regular',
  },
  gcashSubtitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  qrSurface: {
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    marginBottom: 14,
  },
  qrInnerBox: {
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderRadius: 12,
  },
  qrImage: {
    width: 164,
    height: 164,
    borderRadius: 6,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  accountName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  copyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    gap: 5,
  },
  copyPillText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  refHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  demoRefLink: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  noticeStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  noticeIcon: {
    marginRight: 8,
    marginTop: 1,
  },
  noticeText: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    lineHeight: 17,
  },
  summaryBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 14,
    marginBottom: 18,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLineTitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
  },
  summaryLinePrice: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  totalDueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  totalDueLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
  },
  totalDueValue: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 18,
  },
  payPill: {
    height: 54,
    borderRadius: 999,
    backgroundColor: BRAND,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  payIcon: {
    marginRight: 8,
  },
  payPillText: {
    color: STUDIO_INK_DARK,
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 15,
  },
  demoNoteText: {
    textAlign: 'center',
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
    marginTop: 12,
  },
});

export default PaymentModal;
