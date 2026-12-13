import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import useCustomModal from '../hooks/useCustomModal';
import { BRAND, STUDIO_INK_DARK, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import CustomModal from './CustomModal';
import { planLimit, useAIUsage } from '../context/AIUsageContext';

const SAVED_RECEIPTS_KEY = '@vehicare_saved_receipts';

const MONO_FONT = Platform.OS === 'ios' ? 'Courier' : 'monospace';

const BARCODE_WEIGHTS = [
  2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 2, 1,
];

const formatReceiptDate = dateStr => {
  if (!dateStr) {
    return new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(dateStr);
  }
};

/**
 * SubscriptionReceiptModal — React Native thermal receipt printer inspired by
 * React Bits Pro <ReceiptPrinter />. Prints a crisp thermal receipt out of a
 * hardware slot with serrated paper edge and tear-off dismiss animation.
 */
const SubscriptionReceiptModal = ({ visible, onClose, receipt }) => {
  const { usage: liveUsage } = useAIUsage();
  const entitlementText = `5 vehicles · ${planLimit(liveUsage, 'premium')} Revy/mo`;
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { modalState, showModal } = useCustomModal();

  const printSlide = useRef(new Animated.Value(-260)).current;
  const tearTranslate = useRef(new Animated.Value(0)).current;
  const tearOpacity = useRef(new Animated.Value(1)).current;
  const [tearing, setTearing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTearing(false);
    setSaved(false);
    setSaving(false);
    tearTranslate.setValue(0);
    tearOpacity.setValue(1);
    printSlide.setValue(-260);

    Animated.timing(printSlide, {
      toValue: 0,
      duration: 620,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, receipt, printSlide, tearTranslate, tearOpacity]);

  const handleTearOff = () => {
    if (tearing) return;
    setTearing(true);
    Animated.parallel([
      Animated.timing(tearTranslate, {
        toValue: 110,
        duration: 300,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(tearOpacity, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setTearing(false);
      onClose?.();
    });
  };

  if (!visible || !receipt) return null;

  const refNo = receipt.reference_number || receipt.referenceNumber || 'VC-RECEIPT';
  const cycle =
    (receipt.billing_cycle || receipt.cycle || 'monthly') === 'yearly'
      ? 'Yearly'
      : 'Monthly';
  const rawAmount = Number(receipt.amount);
  const amountText = Number.isFinite(rawAmount) && rawAmount > 0
    ? `₱${rawAmount.toFixed(2)}`
    : cycle === 'Yearly'
    ? '₱1,490.00'
    : '₱149.00';
  const method = String(receipt.payment_method || receipt.paymentMethod || 'CARD').toUpperCase();
  const normalizedRefundStatus = String(receipt.refund_status || '').toLowerCase();
  const status = String(
    normalizedRefundStatus === 'processing' || normalizedRefundStatus === 'refunded'
      ? receipt.refund_status
      : receipt.status || 'PENDING',
  ).toUpperCase();
  const dateText = formatReceiptDate(receipt.submitted_at || receipt.created_at || receipt.date);
  const customerName = receipt.customerName || 'VehiCare Member';
  const customerEmail = receipt.customerEmail || '';

  const statusColor =
    status === 'APPROVED' || status === 'ACTIVE'
      ? '#15803D'
      : status === 'REJECTED' || status === 'PROCESSING'
      ? '#DC2626'
      : '#B45309';

  const handleSaveReceipt = async () => {
    if (saving) return;
    setSaving(true);
    const formattedLines = [
      '==============================',
      '       VEHICARE GARAGE        ',
      '     SUBSCRIPTION RECEIPT     ',
      '==============================',
      `REF NO.     : ${refNo}`,
      `DATE        : ${dateText}`,
      `MEMBER      : ${customerName}`,
      ...(customerEmail ? [`EMAIL       : ${customerEmail}`] : []),
      '------------------------------',
      `ITEM        : Premium (${cycle})`,
      `ENTITLEMENT : ${entitlementText}`,
      `METHOD      : ${method}`,
      `STATUS      : ${status}`,
      '------------------------------',
      `TOTAL       : ${amountText}`,
      '==============================',
      'RIDE SAFE WITH REVY · KEEP FOR RECORDS',
    ].join('\n');

    try {
      // 1. Persist receipt locally in AsyncStorage for record-keeping
      try {
        const raw = await AsyncStorage.getItem(SAVED_RECEIPTS_KEY);
        const existing = raw ? JSON.parse(raw) : [];
        const list = Array.isArray(existing) ? existing : [];
        const entry = {
          reference_number: refNo,
          date: dateText,
          customerName,
          customerEmail,
          cycle,
          method,
          status,
          amount: amountText,
          saved_at: new Date().toISOString(),
          text: formattedLines,
        };
        const deduped = [entry, ...list.filter(r => r?.reference_number !== refNo)].slice(0, 30);
        await AsyncStorage.setItem(SAVED_RECEIPTS_KEY, JSON.stringify(deduped));
      } catch (storageErr) {
        console.warn('[SubscriptionReceiptModal] Local receipt save note:', storageErr);
      }

      setSaved(true);

      // 2. Open native OS Share / Save sheet so user can export to Files, Notes, Drive, etc.
      try {
        await Share.share({
          title: `VehiCare Receipt ${refNo}`,
          message: formattedLines,
        });
      } catch (shareErr) {
        if (shareErr?.message && !/cancel/i.test(shareErr.message)) {
          showModal({
            title: 'Receipt Saved',
            message: `Receipt ${refNo} has been saved on this device.`,
            type: 'success',
            primaryLabel: 'OK',
          });
        }
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleTearOff}
    >
      <View
        style={[
          styles.overlay,
          { backgroundColor: isDark ? 'rgba(0,0,0,0.78)' : 'rgba(16,16,20,0.52)' },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={handleTearOff} />

        <View style={styles.printerAssembly}>
          {/* THERMAL PRINTER HARDWARE SLOT */}
          <View style={styles.printerBody}>
            <View style={styles.printerTopRow}>
              <View style={styles.ledRow}>
                <View style={styles.ledGreen} />
                <Text style={styles.printerModelText}>VEHICARE THERMAL · T-80</Text>
              </View>
              <TouchableOpacity
                onPress={handleTearOff}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={styles.printerCloseBtn}
              >
                <Icon name="close" size={16} color="#A1A1AA" />
              </TouchableOpacity>
            </View>
            <View style={styles.paperSlot} />
          </View>

          {/* CLIPPED EXIT SLOT SO RECEIPT FEEDS OUT REALISTICALLY */}
          <View style={styles.paperFeedMask}>
            <Animated.View
              style={[
                styles.receiptPaper,
                {
                  opacity: tearOpacity,
                  transform: [
                    { translateY: Animated.add(printSlide, tearTranslate) },
                  ],
                },
              ]}
            >
              {/* Top paper exit shadow */}
              <View style={styles.paperTopShadow} />

              <View style={styles.paperContent}>
                <Text style={styles.merchantTitle}>VEHICARE GARAGE</Text>
                <Text style={styles.merchantSub}>SUBSCRIPTION RECEIPT</Text>

                <Text style={styles.dashedRule}>
                  - - - - - - - - - - - - - - - - - - - -
                </Text>

                <ReceiptRow label="REF NO." value={refNo} bold />
                <ReceiptRow label="DATE" value={dateText} />
                <ReceiptRow label="MEMBER" value={customerName} />
                {customerEmail ? <ReceiptRow label="EMAIL" value={customerEmail} /> : null}

                <Text style={styles.dashedRule}>
                  - - - - - - - - - - - - - - - - - - - -
                </Text>

                <ReceiptRow label="ITEM" value={`Premium (${cycle})`} bold />
                <ReceiptRow label="ENTITLEMENT" value={entitlementText} />
                <ReceiptRow label="METHOD" value={method} />
                <ReceiptRow label="STATUS" value={status} valueColor={statusColor} bold />

                <Text style={styles.dashedRule}>
                  - - - - - - - - - - - - - - - - - - - -
                </Text>

                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>TOTAL</Text>
                  <Text style={styles.totalValue}>{amountText}</Text>
                </View>

                {/* Thermal Barcode */}
                <View style={styles.barcodeWrap}>
                  {BARCODE_WEIGHTS.map((w, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.barcodeBar,
                        { width: w, marginRight: idx % 3 === 0 ? 3 : 1.5 },
                      ]}
                    />
                  ))}
                </View>

                <Text style={styles.receiptFooter}>
                  RIDE SAFE WITH REVY · KEEP FOR RECORDS
                </Text>
              </View>

              {/* Serrated Tear-Off Edge */}
              <View style={styles.serratedRow}>
                {Array.from({ length: 18 }).map((_, idx) => (
                  <View key={idx} style={styles.tooth} />
                ))}
              </View>
            </Animated.View>
          </View>

          {/* ACTION PILLS: SAVE RECEIPT & TEAR OFF */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              activeOpacity={0.86}
              onPress={handleSaveReceipt}
              disabled={saving}
              style={[
                styles.savePill,
                {
                  backgroundColor: saved
                    ? STUDIO_LIME
                    : isDark
                    ? '#23232B'
                    : '#FFFFFF',
                },
              ]}
            >
              <Icon
                name={saved ? 'check-circle' : 'save-alt'}
                size={16}
                color={saved ? STUDIO_INK_DARK : isDark ? '#F5F5F7' : STUDIO_INK_DARK}
              />
              <Text
                style={[
                  styles.savePillText,
                  { color: saved ? STUDIO_INK_DARK : isDark ? '#F5F5F7' : STUDIO_INK_DARK },
                ]}
              >
                {saved ? 'Saved' : saving ? 'Saving...' : 'Save Receipt'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.86}
              onPress={handleTearOff}
              style={styles.tearPill}
            >
              <Icon name="content-cut" size={16} color={STUDIO_INK_DARK} />
              <Text style={styles.tearPillText}>Tear Off</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
    <CustomModal {...modalState} />
    </>
  );
};

const ReceiptRow = ({ label, value, bold = false, valueColor = '#18181B' }) => (
  <View style={styles.row}>
    <Text style={styles.rowLabel}>{label}</Text>
    <Text
      style={[
        styles.rowValue,
        bold && styles.rowValueBold,
        { color: valueColor },
      ]}
      numberOfLines={1}
    >
      {value}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  printerAssembly: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  printerBody: {
    width: '100%',
    backgroundColor: '#1E1E24',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    zIndex: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 18,
    elevation: 12,
  },
  printerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  ledRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ledGreen: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: STUDIO_LIME,
  },
  printerModelText: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    letterSpacing: 1.2,
    color: '#A1A1AA',
    fontWeight: '700',
  },
  printerCloseBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paperSlot: {
    height: 10,
    borderRadius: 5,
    backgroundColor: '#09090B',
  },
  paperFeedMask: {
    width: '90%',
    marginTop: -6,
    overflow: 'hidden',
    paddingBottom: 12,
  },
  receiptPaper: {
    backgroundColor: '#FAF9F4',
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 10,
  },
  paperTopShadow: {
    height: 8,
    backgroundColor: 'rgba(0,0,0,0.08)',
  },
  paperContent: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 14,
  },
  merchantTitle: {
    fontFamily: MONO_FONT,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1.8,
    color: '#18181B',
    textAlign: 'center',
  },
  merchantSub: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    letterSpacing: 1.4,
    color: '#71717A',
    textAlign: 'center',
    marginTop: 2,
  },
  dashedRule: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    color: '#A1A1AA',
    textAlign: 'center',
    marginVertical: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
    gap: 8,
  },
  rowLabel: {
    fontFamily: MONO_FONT,
    fontSize: 10.5,
    color: '#71717A',
  },
  rowValue: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    color: '#18181B',
    textAlign: 'right',
    flexShrink: 1,
  },
  rowValueBold: {
    fontWeight: '700',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 2,
    marginBottom: 14,
  },
  totalLabel: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: '700',
    color: '#18181B',
  },
  totalValue: {
    fontFamily: MONO_FONT,
    fontSize: 18,
    fontWeight: '700',
    color: '#18181B',
  },
  barcodeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 30,
    marginBottom: 8,
  },
  barcodeBar: {
    height: '100%',
    backgroundColor: '#18181B',
  },
  receiptFooter: {
    fontFamily: MONO_FONT,
    fontSize: 9,
    letterSpacing: 0.8,
    color: '#71717A',
    textAlign: 'center',
  },
  serratedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    overflow: 'hidden',
    height: 7,
    backgroundColor: 'transparent',
  },
  tooth: {
    width: 10,
    height: 10,
    backgroundColor: '#FAF9F4',
    transform: [{ rotate: '45deg' }, { translateY: -5 }],
  },
  actionsRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    width: '100%',
  },
  savePill: {
    flex: 1,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  savePillText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13.5,
  },
  tearPill: {
    flex: 1,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: BRAND,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  tearPillText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13.5,
    color: STUDIO_INK_DARK,
  },
});

export default React.memo(SubscriptionReceiptModal);
