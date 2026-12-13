import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {
  cancelActiveSubscription,
  getPaymentHistory,
  getSubscriptionStatus,
  requestPaymentCancellation,
  subscribePlan,
} from '../api/subscriptionApi';
import vehicleApi from '../api/vehicleApi';
import CancelRequestModal from '../components/CancelRequestModal';
import CustomModal from '../components/CustomModal';
import PaymentModal from '../components/PaymentModal';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import SubscriptionReceiptModal from '../components/SubscriptionReceiptModal';
import { planLimit, useAIUsage } from '../context/AIUsageContext';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import useCustomModal from '../hooks/useCustomModal';
import useRealtimeUpdates from '../hooks/useRealtimeUpdates';
import {
  BRAND,
  STUDIO_INK_DARK,
  STUDIO_LIME,
  STUDIO_PAPER,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { getErrorMessage } from '../utils/networkError';

const formatDate = dateStr => {
  if (!dateStr) return null;
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
};

const ManagePlanScreen = ({ navigation }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { user, refreshUser } = useAuth();
  const { openSidebar } = useSidebar();
  const { refreshUsage, usage: liveUsage } = useAIUsage();
  const { modalState, showModal } = useCustomModal();

  const surfaceBg = isDark ? '#16161B' : '#FFFFFF';
  const paperBg = isDark ? STUDIO_PAPER : '#101014';
  const paperText = isDark ? STUDIO_INK_DARK : '#FFFFFF';

  const plan = user?.subscription_plan || 'free';
  const isGuest = !user;
  const isPremium = plan === 'premium';
  const isFree = plan === 'free' || !isPremium;

  const subscriptionCycle = user?.subscription_cycle || 'monthly';
  const subscriptionStatus = user?.subscription_status || (isPremium ? 'active' : 'none');
  const expiresAt = user?.subscription_expires_at || null;
  const vehicleLimit = user?.vehicle_limit ?? (isPremium ? 5 : 1);

  const [selectedCycle, setSelectedCycle] = useState('monthly');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState(null);

  const [registeredVehicles, setRegisteredVehicles] = useState([]);
  const [vehicleLoading, setVehicleLoading] = useState(true);

  const [restrictionState, setRestrictionState] = useState('none');
  const [canSubmitPayment, setCanSubmitPayment] = useState(true);
  const [activePayment, setActivePayment] = useState(null);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [statusLoading, setStatusLoading] = useState(true);

  const [cancelTarget, setCancelTarget] = useState(null); // { kind, payment }
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const pendingPayment =
    (restrictionState === 'pending_verification' || restrictionState === 'cancellation_requested') &&
    activePayment?.status === 'pending'
      ? activePayment
      : null;
  const paidPayment = isPremium
    ? paymentHistory.find(
        p => p.status === 'approved' && !p.subscription_revoked_at,
      ) || null
    : null;
  const cancellationNoticePayment =
    [activePayment, ...paymentHistory].find(
      p => p && p.cancellation_status === 'requested',
    ) || null;
  const declinedCancellation = !cancellationNoticePayment
    ? paymentHistory.find(p => p.cancellation_status === 'declined') || null
    : null;

  const openCancelRequest = (kind, payment = null) => {
    setCancelError('');
    setCancelTarget({ kind, payment });
  };

  const handleSubmitCancel = async reason => {
    if (!cancelTarget || cancelSubmitting) return;
    setCancelSubmitting(true);
    setCancelError('');
    try {
      const kind = cancelTarget.kind;
      let res;
      if (cancelTarget.payment?.id) {
        res = await requestPaymentCancellation(cancelTarget.payment.id, reason);
      } else {
        res = await cancelActiveSubscription(reason);
      }
      setCancelTarget(null);
      await loadSubscriptionData({ refreshAuth: true });
      if (res?.cancelled_immediately) {
        showModal({
          title: 'Subscription Cancelled',
          message:
            res?.message ||
            'Your Premium subscription has been cancelled and your account is now on the Free plan.',
          type: 'info',
          primaryLabel: 'Got it',
        });
      } else {
        showModal({
          title: 'Cancellation Request Sent',
          message:
            kind === 'subscription'
              ? 'An admin will review your reason and decide on your refund. Your Premium plan stays active until then.'
              : 'An admin will review your reason and decide on your refund. We will update this screen as soon as they respond.',
          type: 'info',
          primaryLabel: 'Got it',
        });
      }
    } catch (error) {
      const validationErrors = error?.response?.data?.errors;
      const firstValidationError = validationErrors
        ? Object.values(validationErrors).flat()[0]
        : null;
      setCancelError(
        firstValidationError ||
          getErrorMessage(error, 'Could not send your cancellation request. Please try again.'),
      );
    } finally {
      setCancelSubmitting(false);
    }
  };

  const isCurrentMonthly = isPremium && subscriptionCycle === 'monthly';
  const isCurrentYearly = isPremium && subscriptionCycle === 'yearly';

  const isMonthlyDisabled =
    isCurrentMonthly ||
    restrictionState === 'pending_verification' ||
    restrictionState === 'cancellation_requested' ||
    restrictionState === 'refund_processing';
  const isYearlyDisabled =
    isCurrentYearly ||
    restrictionState === 'pending_verification' ||
    restrictionState === 'cancellation_requested' ||
    restrictionState === 'refund_processing';

  const currentVehicleLimit = vehicleLimit;
  const registeredVehicleCount = registeredVehicles.length;
  const availableSpaces = Math.max(0, currentVehicleLimit - registeredVehicleCount);

  const vehicleUsagePercent = Math.min(
    100,
    currentVehicleLimit > 0
      ? Math.round((registeredVehicleCount / currentVehicleLimit) * 100)
      : 0,
  );

  const planLabel = isPremium
    ? 'Premium Plan'
    : isFree && !isGuest
    ? 'Free Plan'
    : 'Guest';
  const planDescription = isPremium
    ? 'Full VehiCare access — diagnose, repair, and track every ride in your garage.'
    : 'Essential vehicle care with beginner-friendly Revy diagnosis and routine checks.';

  const features = useMemo(() => {
    if (isPremium) {
      return [
        {
          title: 'Up to 5 vehicle profiles',
          desc: 'Keep all your rides organized in one place.',
        },
        {
          title: `${planLimit(liveUsage, 'premium')} Revy consultations / month`,
          desc: 'Vehicle-specific guidance whenever you need it.',
        },
        {
          title: 'Deep diagnostic reasoning',
          desc: 'Understand probable causes with clear evidence.',
        },
        {
          title: 'Step-by-step repair guides',
          desc: 'DIY instructions & professional repair notes.',
        },
        {
          title: 'Itemized repair estimates',
          desc: 'See parts and labor expectations separately.',
        },
        {
          title: 'Vehicle history analysis',
          desc: 'Insights across repairs and completed maintenance.',
        },
      ];
    }
    return [
      {
        title: '1 vehicle profile',
        desc: 'Save and track your primary vehicle.',
      },
      {
        title: `${planLimit(liveUsage, 'free')} Revy consultations / month`,
        desc: 'Essential vehicle-specific diagnostic help.',
      },
      {
        title: 'Plausible causes & DIY checks',
        desc: 'Safe guidance for common vehicle symptoms.',
      },
      {
        title: 'Estimated repair cost ranges',
        desc: 'General cost expectations before visiting shops.',
      },
    ];
  }, [isPremium, liveUsage]);

  const restrictionStateRef = useRef(restrictionState);
  useEffect(() => {
    restrictionStateRef.current = restrictionState;
  }, [restrictionState]);

  const refreshUserRef = useRef(refreshUser);
  useEffect(() => {
    refreshUserRef.current = refreshUser;
  }, [refreshUser]);

  const refreshUsageRef = useRef(refreshUsage);
  useEffect(() => {
    refreshUsageRef.current = refreshUsage;
  }, [refreshUsage]);

  const loadSubscriptionData = useCallback(
    async (options = {}) => {
      if (isGuest) {
        setStatusLoading(false);
        return;
      }

      try {
        const statusRes = await getSubscriptionStatus();
        if (statusRes?.status === 'success') {
          const nextRestriction = statusRes.restriction_state || 'none';
          const prevRestriction = restrictionStateRef.current;
          restrictionStateRef.current = nextRestriction;
          setRestrictionState(nextRestriction);
          setCanSubmitPayment(statusRes.can_submit_payment ?? true);
          setActivePayment(statusRes.active_payment || null);

          if (
            (options.refreshAuth || prevRestriction !== nextRestriction) &&
            typeof refreshUserRef.current === 'function'
          ) {
            await refreshUserRef.current();
            refreshUsageRef.current?.().catch?.(() => {});
          }
        }

        const historyRes = await getPaymentHistory();
        if (historyRes?.status === 'success' && Array.isArray(historyRes.payments)) {
          setPaymentHistory(historyRes.payments);
        }
      } catch (e) {
        console.warn('Error loading subscription payment info:', e?.message || e);
      } finally {
        setStatusLoading(false);
      }
    },
    [isGuest],
  );

  useEffect(() => {
    const loadVehicles = async () => {
      setVehicleLoading(true);
      try {
        const vehicles = await vehicleApi.getMyVehicles();
        setRegisteredVehicles(Array.isArray(vehicles) ? vehicles : []);
      } catch (error) {
        console.warn('Unable to load registered vehicles:', error?.message || error);
        setRegisteredVehicles([]);
      } finally {
        setVehicleLoading(false);
      }
    };

    if (!isGuest) {
      loadVehicles();
      loadSubscriptionData();
    } else {
      setRegisteredVehicles([]);
      setVehicleLoading(false);
      setStatusLoading(false);
    }
  }, [isGuest, loadSubscriptionData]);

  useEffect(() => {
    if (
      isGuest ||
      (restrictionState !== 'pending_verification' &&
        restrictionState !== 'cancellation_requested' &&
        restrictionState !== 'refund_processing')
    ) {
      return undefined;
    }

    const intervalId = setInterval(() => {
      loadSubscriptionData({ refreshAuth: true });
    }, 5000);
    intervalId?.unref?.();

    return () => clearInterval(intervalId);
  }, [isGuest, restrictionState, loadSubscriptionData]);

  useEffect(() => {
    if (isGuest || !AppState?.addEventListener) {
      return undefined;
    }

    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        loadSubscriptionData({ refreshAuth: true });
      }
    });

    return () => {
      subscription?.remove?.();
    };
  }, [isGuest, loadSubscriptionData]);

  const handleRealtimePaymentUpdate = useCallback(
    async eventData => {
      if (typeof refreshUser === 'function') {
        await refreshUser();
      }
      if (eventData?.state_data) {
        setRestrictionState(eventData.state_data.restriction_state || 'none');
        setCanSubmitPayment(eventData.state_data.can_submit_payment ?? true);
        setActivePayment(eventData.state_data.active_payment || null);
        if (Array.isArray(eventData.state_data.payments)) {
          setPaymentHistory(eventData.state_data.payments);
        }
      }
      await loadSubscriptionData();
    },
    [refreshUser, loadSubscriptionData],
  );

  useRealtimeUpdates(user?.id, {
    'payment.updated': handleRealtimePaymentUpdate,
  });

  const handleSelectPlan = cycle => {
    if (isGuest) {
      showModal({
        title: 'Sign In Required',
        message:
          'Please sign in or create a free VehiCare account before upgrading to Premium.',
        type: 'info',
        primaryLabel: 'Sign In',
        secondaryLabel: 'Cancel',
        onPrimaryPress: () => navigation.navigate('Login'),
      });
      return;
    }

    if (restrictionState === 'pending_verification') {
      showModal({
        title: 'Payment Pending Verification',
        message:
          'Your previous payment is currently awaiting review by VehiCare admin. Please wait for verification.',
        type: 'warning',
        primaryLabel: 'Got it',
      });
      return;
    }

    if (restrictionState === 'refund_processing') {
      showModal({
        title: 'Refund in Progress',
        message:
          'Your previous payment is currently being refunded. Please wait until your refund is completed before submitting another payment.',
        type: 'warning',
        primaryLabel: 'Got it',
      });
      return;
    }

    if (
      (cycle === 'monthly' && isCurrentMonthly) ||
      (cycle === 'yearly' && isCurrentYearly)
    ) {
      showModal({
        title: 'Active Plan',
        message: `You are already subscribed to the Premium ${
          cycle === 'yearly' ? 'Yearly' : 'Monthly'
        } plan.`,
        type: 'info',
        primaryLabel: 'OK',
      });
      return;
    }

    setSelectedCycle(cycle);
    setShowConfirmModal(true);
  };

  const handleChangeBilling = () => {
    if (subscriptionCycle === 'yearly') {
      return;
    }

    if (restrictionState === 'pending_verification') {
      showModal({
        title: 'Payment Pending Verification',
        message:
          'Your previous payment is currently awaiting review by VehiCare admin. Please wait for verification.',
        type: 'warning',
        primaryLabel: 'Got it',
      });
      return;
    }

    if (restrictionState === 'cancellation_requested') {
      showModal({
        title: 'Cancellation Pending',
        message:
          'Your cancellation request is currently awaiting admin review. Please wait until it is resolved.',
        type: 'warning',
        primaryLabel: 'Got it',
      });
      return;
    }

    if (restrictionState === 'refund_processing') {
      showModal({
        title: 'Refund in Progress',
        message:
          'Your previous payment is currently being refunded. Please wait until your refund is completed before submitting another payment.',
        type: 'warning',
        primaryLabel: 'Got it',
      });
      return;
    }

    setSelectedCycle('yearly');
    setShowConfirmModal(true);
  };

  const handleConfirmPayment = async paymentData => {
    if (
      isSubmitting ||
      !canSubmitPayment ||
      restrictionState === 'pending_verification' ||
      restrictionState === 'refund_processing'
    ) {
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await subscribePlan(
        'premium',
        selectedCycle,
        paymentData?.paymentMethod || 'card',
        paymentData?.referenceNumber || null,
      );

      setShowConfirmModal(false);
      setRestrictionState('pending_verification');
      setCanSubmitPayment(false);
      if (res?.payment) {
        setActivePayment(res.payment);
      }

      if (typeof refreshUser === 'function') {
        await refreshUser();
      }

      await loadSubscriptionData();

      const priceText = selectedCycle === 'yearly' ? '₱1,490.00' : '₱149.00';
      const printedReceipt = {
        reference_number: res?.payment?.reference_number || `VC-${Date.now().toString().slice(-6)}`,
        billing_cycle: selectedCycle,
        amount: selectedCycle === 'yearly' ? 1490 : 149,
        payment_method: paymentData?.paymentMethod || 'card',
        status: 'pending',
        submitted_at: new Date().toISOString(),
        customerName: user?.name || 'VehiCare Member',
        customerEmail: user?.email || '',
      };

      showModal({
        title: 'Payment Submitted — Pending Verification',
        message: `Your ${priceText} Premium payment request has been received (Ref: ${printedReceipt.reference_number}). Premium access will activate once verified.`,
        type: 'info',
        primaryLabel: 'Print Receipt',
        secondaryLabel: 'Done',
        onConfirm: () => setActiveReceipt(printedReceipt),
      });
    } catch (error) {
      console.error('Subscription error:', error);
      const validationErrors = error?.response?.data?.errors;
      const firstValidationError = validationErrors
        ? Object.values(validationErrors).flat()[0]
        : null;
      const message =
        firstValidationError ||
        error?.response?.data?.payment?.[0] ||
        getErrorMessage(error, 'Failed to process subscription payment.');
      showModal({
        title: 'Submission Failed',
        message,
        type: 'error',
        primaryLabel: 'Close',
        destructive: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const showSkeleton = useScreenSkeleton(statusLoading || vehicleLoading, 'ManagePlan');

  if (showSkeleton) {
    return (
      <SafeAreaView
        edges={['top']}
        style={[styles.container, { backgroundColor: theme.background }]}
      >
        <SkeletonLoader variant="managePlan" />
      </SafeAreaView>
    );
  }

  const cycleActionLabel = cycle => {
    if (isSubmitting && selectedCycle === cycle) return 'Processing…';
    if (restrictionState === 'cancellation_requested') return 'Cancelling';
    if (restrictionState === 'pending_verification') return 'Pending';
    if (restrictionState === 'refund_processing') return 'Refunding';
    return 'Select';
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          onMenu={openSidebar}
          topLabel="Manage"
          bottomLabel="plan"
        />

        {/* WORKFLOW RESTRICTION STRIPS */}
        {(restrictionState === 'pending_verification' ||
          (restrictionState === 'cancellation_requested' && activePayment?.status === 'pending')) &&
        activePayment ? (
          <View
            testID="pending-verification-status"
            style={[
              styles.noticeStrip,
              { borderBottomColor: theme.border },
            ]}
          >
            <View style={styles.noticeStatusRow}>
              <View style={[styles.noticeStatusDot, { backgroundColor: '#F59E0B' }]} />
              <Text style={[styles.noticeEyebrow, { color: '#F59E0B' }]}>
                VERIFICATION PENDING
              </Text>
            </View>
            <Text style={[styles.noticeTitle, { color: theme.text }]}>
              Payment under review
            </Text>
            <View style={styles.pendingPaymentRow}>
              <Text
                style={[styles.noticeBody, styles.pendingPaymentDetails, { color: theme.textSecondary }]}
                numberOfLines={2}
              >
                Ref {activePayment.reference_number} · ₱
                {Number(activePayment.amount).toFixed(2)} (
                {activePayment.billing_cycle === 'yearly' ? 'Yearly' : 'Monthly'})
              </Text>
              {pendingPayment && !pendingPayment.cancellation_status ? (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => openCancelRequest('payment', pendingPayment)}
                  style={[
                    styles.cancelActionBtn,
                    {
                      backgroundColor: theme.subtleFill,
                      borderColor: theme.border,
                      flexShrink: 0,
                      marginTop: 0,
                    },
                  ]}
                >
                  <Text style={styles.cancelActionText}>Cancel payment</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            {activePayment.cancellation_status === 'requested' ? (
              <Text style={[styles.noticeBody, { color: '#F59E0B', marginTop: 8 }]}>
                Cancellation requested — waiting for admin to review your refund.
              </Text>
            ) : null}
          </View>
        ) : null}

        {declinedCancellation ? (
          <View
            style={[
              styles.noticeStrip,
              { borderBottomColor: theme.border },
            ]}
          >
            <Text style={[styles.noticeEyebrow, { color: theme.textSecondary }]}>
              REFUND DECLINED
            </Text>
            <Text style={[styles.noticeBody, { color: theme.textSecondary }]}>
              Ref {declinedCancellation.reference_number}
              {declinedCancellation.cancellation_admin_note
                ? ` · ${declinedCancellation.cancellation_admin_note}`
                : ''}
            </Text>
          </View>
        ) : null}

        {restrictionState === 'refund_processing' && activePayment ? (
          <View
            style={[
              styles.noticeStrip,
              { borderBottomColor: theme.border },
            ]}
          >
            <Text style={[styles.noticeEyebrow, { color: '#EF4444' }]}>
              REFUND IN PROGRESS
            </Text>
            <Text style={[styles.noticeTitle, { color: theme.text }]}>
              Previous payment rejected
            </Text>
            <Text style={[styles.noticeBody, { color: theme.textSecondary }]}>
              Ref {activePayment.reference_number} · ₱
              {Number(activePayment.amount).toFixed(2)} · Processing (1–3 business days)
            </Text>
          </View>
        ) : null}

        {restrictionState === 'refund_completed' && activePayment ? (
          <View
            style={[
              styles.noticeStrip,
              { borderBottomColor: theme.border },
            ]}
          >
            <Text style={[styles.noticeEyebrow, { color: '#3B82F6' }]}>
              REFUND COMPLETED
            </Text>
            <Text style={[styles.noticeBody, { color: theme.textSecondary }]}>
              Your previous payment has been refunded. You may submit a new payment now.
            </Text>
          </View>
        ) : null}

        {/* CURRENT PLAN OVERVIEW — open tonal surface */}
        <View style={[styles.heroBlock, { backgroundColor: surfaceBg }]}>
          <View style={styles.heroTopRow}>
            <View>
              <View style={styles.statusInlineRow}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isPremium ? STUDIO_LIME : BRAND },
                  ]}
                />
                <Text style={[styles.heroEyebrow, { color: theme.textSecondary }]}>
                  CURRENT PLAN ·{' '}
                  {subscriptionStatus === 'active'
                    ? 'ACTIVE'
                    : subscriptionStatus.toUpperCase()}
                </Text>
              </View>
              <Text style={[styles.heroTitle, { color: theme.text }]}>{planLabel}</Text>
            </View>

            <Icon name="verified" size={24} color={BRAND} />
          </View>

          <Text style={[styles.heroDesc, { color: theme.textSecondary }]}>
            {planDescription}
          </Text>

          {!isGuest ? (
            <View style={[styles.usageBlock, { borderTopColor: theme.border }]}>
              <View style={styles.usageHeaderRow}>
                <Text style={[styles.usageLabel, { color: theme.textSecondary }]}>
                  Vehicle profiles
                </Text>
                <Text style={[styles.usageValue, { color: theme.text }]}>
                  {registeredVehicleCount} / {currentVehicleLimit}
                </Text>
              </View>

              <View
                style={[
                  styles.progressTrack,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255,255,255,0.08)'
                      : 'rgba(16,16,20,0.08)',
                  },
                ]}
              >
                <View
                  style={[styles.progressFill, { width: `${vehicleUsagePercent}%` }]}
                />
              </View>

              <Text style={[styles.usageCaption, { color: theme.textSecondary }]}>
                {vehicleLoading
                  ? 'Loading vehicles…'
                  : `${availableSpaces} vehicle ${
                      availableSpaces === 1 ? 'slot' : 'slots'
                    } available`}
              </Text>
            </View>
          ) : null}
        </View>

        {/* INCLUDED FEATURES — open hairline list */}
        <View style={styles.section}>
          <Text style={[styles.sectionEyebrow, { color: BRAND }]}>INCLUDED</Text>
          <Text style={[styles.sectionHeading, { color: theme.text }]}>
            What comes with {planLabel}
          </Text>

          <View style={[styles.hairlineList, { borderTopColor: theme.border }]}>
            {features.map((item, idx) => (
              <View
                key={idx}
                style={[styles.featureRow, { borderBottomColor: theme.border }]}
              >
                <Icon name="check" size={16} color={BRAND} style={styles.checkIcon} />
                <View style={styles.featureTextWrap}>
                  <Text style={[styles.featureTitle, { color: theme.text }]}>
                    {item.title}
                  </Text>
                  <Text style={[styles.featureDesc, { color: theme.textSecondary }]}>
                    {item.desc}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* UPGRADE / BILLING CYCLE */}
        <View style={styles.section}>
          <Text style={[styles.sectionEyebrow, { color: BRAND }]}>
            {isPremium ? 'BILLING' : 'UPGRADE'}
          </Text>
          <Text style={[styles.sectionHeading, { color: theme.text }]}>
            {isPremium ? 'Subscription cycle' : 'Choose a billing cycle'}
          </Text>

          {!isPremium ? (
            <View style={styles.planCardsWrap}>
              {/* Monthly */}
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={isSubmitting || isMonthlyDisabled}
                onPress={() => handleSelectPlan('monthly')}
                style={[
                  styles.planRowCard,
                  {
                    backgroundColor: surfaceBg,
                    opacity: isSubmitting || isMonthlyDisabled ? 0.6 : 1,
                  },
                ]}
              >
                <View style={styles.planRowLeft}>
                  <Text style={[styles.planOptionTitle, { color: theme.text }]}>
                    Premium Monthly
                  </Text>
                  <Text style={[styles.planOptionPrice, { color: theme.text }]}>
                    ₱149{' '}
                    <Text style={[styles.planOptionPer, { color: theme.textSecondary }]}>
                      / month
                    </Text>
                  </Text>
                  <Text style={[styles.planOptionSub, { color: theme.textSecondary }]}>
                    Up to 5 vehicles · Cancel anytime
                  </Text>
                </View>

                <View style={[styles.selectPill, { backgroundColor: paperBg }]}>
                  <Text style={[styles.selectPillText, { color: paperText }]}>
                    {cycleActionLabel('monthly')}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Yearly */}
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={isSubmitting || isYearlyDisabled}
                onPress={() => handleSelectPlan('yearly')}
                style={[
                  styles.planRowCard,
                  {
                    backgroundColor: surfaceBg,
                    opacity: isSubmitting || isYearlyDisabled ? 0.6 : 1,
                  },
                ]}
              >
                <View style={styles.planRowLeft}>
                  <Text style={[styles.saveEyebrow, { color: BRAND }]}>SAVE 17%</Text>
                  <Text style={[styles.planOptionTitle, { color: theme.text }]}>
                    Premium Yearly
                  </Text>
                  <Text style={[styles.planOptionPrice, { color: theme.text }]}>
                    ₱1,490{' '}
                    <Text style={[styles.planOptionPer, { color: theme.textSecondary }]}>
                      / year
                    </Text>
                  </Text>
                  <Text style={[styles.planOptionSub, { color: theme.textSecondary }]}>
                    ₱124 / mo · Up to 5 vehicles
                  </Text>
                </View>

                <View style={styles.selectPillOrange}>
                  <Text style={styles.selectPillOrangeText}>
                    {cycleActionLabel('yearly')}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={[styles.manageBlock, { backgroundColor: surfaceBg }]}>
              <View>
                <Text style={[styles.saveEyebrow, { color: BRAND }]}>
                  {subscriptionCycle === 'yearly'
                    ? 'ACTIVE YEARLY PLAN'
                    : 'ACTIVE MONTHLY PLAN'}
                </Text>
                <Text style={[styles.planOptionTitle, { color: theme.text }]}>
                  Current Active Plan
                </Text>
                <Text style={[styles.manageSub, { color: theme.textSecondary }]}>
                  {subscriptionCycle === 'yearly'
                    ? 'Yearly (₱1,490/yr)'
                    : 'Monthly (₱149/mo)'}
                  {expiresAt ? ` · Renews ${formatDate(expiresAt)}` : ''}
                </Text>
              </View>

              {subscriptionCycle === 'monthly' ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={
                    isSubmitting ||
                    restrictionState === 'pending_verification' ||
                    restrictionState === 'cancellation_requested' ||
                    restrictionState === 'refund_processing'
                  }
                  onPress={handleChangeBilling}
                  style={[
                    styles.switchCyclePill,
                    (isSubmitting ||
                      restrictionState === 'pending_verification' ||
                      restrictionState === 'cancellation_requested' ||
                      restrictionState === 'refund_processing') && { opacity: 0.55 },
                  ]}
                >
                  <Text style={styles.switchCycleText}>
                    {isSubmitting
                      ? 'Processing…'
                      : restrictionState === 'cancellation_requested'
                      ? 'Cancellation Pending'
                      : restrictionState === 'pending_verification'
                      ? 'Verification Pending'
                      : restrictionState === 'refund_processing'
                      ? 'Refund in Progress'
                      : 'Switch to Yearly — ₱1,490/yr'}
                  </Text>
                </TouchableOpacity>
              ) : null}

              {paidPayment && paidPayment.cancellation_status === 'requested' ? (
                <Text style={[styles.manageSub, { color: '#F59E0B' }]}>
                  Cancellation requested — waiting for admin to review your refund.
                </Text>
              ) : !paidPayment?.cancellation_status ? (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => openCancelRequest('subscription', paidPayment)}
                  style={[
                    styles.cancelSubBtn,
                    { backgroundColor: isDark ? 'rgba(239, 68, 68, 0.08)' : 'rgba(239, 68, 68, 0.06)' },
                  ]}
                >
                  <Icon name="cancel" size={16} color="#EF4444" />
                  <Text style={styles.cancelSubText}>Cancel subscription</Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() =>
                  setActiveReceipt(
                    paymentHistory[0]
                      ? {
                          ...paymentHistory[0],
                          customerName: user?.name || 'VehiCare Member',
                          customerEmail: user?.email || '',
                        }
                      : {
                          reference_number: `VC-${String(user?.id || '001').padStart(4, '0')}`,
                          billing_cycle: subscriptionCycle,
                          amount: subscriptionCycle === 'yearly' ? 1490 : 149,
                          payment_method: 'CARD',
                          status: 'approved',
                          submitted_at: expiresAt || new Date().toISOString(),
                          customerName: user?.name || 'VehiCare Member',
                          customerEmail: user?.email || '',
                        },
                  )
                }
                style={[styles.receiptInlineBtn, { backgroundColor: isDark ? '#1E1E25' : '#F3F4F6' }]}
              >
                <Icon name="receipt-long" size={16} color={BRAND} />
                <Text style={[styles.receiptInlineText, { color: theme.text }]}>
                  Print Thermal Receipt
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* PAYMENT HISTORY */}
        {paymentHistory.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
              RECORDS
            </Text>
            <Text style={[styles.sectionHeading, { color: theme.text }]}>
              Payment History
            </Text>

            <View style={[styles.hairlineList, { borderTopColor: theme.border }]}>
              {paymentHistory.map(item => {
                const normalizedRefundStatus = String(item.refund_status || '')
                  .toLowerCase()
                  .trim();
                const normalizedCancellationStatus = String(
                  item.cancellation_status || '',
                )
                  .toLowerCase()
                  .trim();
                const normalizedBaseStatus = String(item.status || 'pending')
                  .toLowerCase()
                  .trim();

                let statusLabel = normalizedBaseStatus
                  .replace(/_/g, ' ')
                  .toUpperCase();
                let statusColor =
                  normalizedBaseStatus === 'approved'
                    ? isDark
                      ? STUDIO_LIME
                      : '#16A34A'
                    : normalizedBaseStatus === 'rejected' ||
                      normalizedBaseStatus === 'cancelled' ||
                      normalizedBaseStatus === 'canceled'
                    ? '#EF4444'
                    : '#F59E0B';

                if (normalizedRefundStatus === 'processing') {
                  statusLabel = 'REFUND PROCESSING';
                  statusColor = '#F59E0B';
                } else if (normalizedRefundStatus === 'refunded') {
                  statusLabel = 'REFUNDED';
                  statusColor = '#38BDF8';
                } else if (normalizedCancellationStatus === 'requested') {
                  statusLabel = 'CANCELLATION REQUESTED';
                  statusColor = '#F59E0B';
                }

                return (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.75}
                    onPress={() =>
                      setActiveReceipt({
                        ...item,
                        customerName: user?.name || 'VehiCare Member',
                        customerEmail: user?.email || '',
                      })
                    }
                    style={[styles.historyRow, { borderBottomColor: theme.border }]}
                  >
                    <View style={styles.historyLeft}>
                      <Text style={[styles.historyRef, { color: theme.text }]}>
                        {item.reference_number}
                      </Text>
                      <Text style={[styles.historyMeta, { color: theme.textSecondary }]}>
                        {item.billing_cycle === 'yearly' ? 'Yearly' : 'Monthly'} ·{' '}
                        {item.payment_method?.toUpperCase()} ·{' '}
                        {formatDate(item.submitted_at || item.created_at)}
                      </Text>
                    </View>

                    <View style={styles.historyRight}>
                      <Text style={[styles.historyAmount, { color: theme.text }]}>
                        ₱{Number(item.amount).toFixed(2)}
                      </Text>
                      <View style={styles.receiptLinkRow}>
                        <Text style={[styles.historyStatus, { color: statusColor }]}>
                          {statusLabel}
                        </Text>
                        <Icon name="receipt-long" size={14} color={BRAND} />
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* BILLING SUPPORT */}
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => navigation.navigate('HelpSupport')}
          style={[
            styles.helpRow,
            { borderTopColor: theme.border, borderBottomColor: theme.border },
          ]}
        >
          <Icon name="support-agent" size={20} color={BRAND} />
          <View style={styles.helpTextWrap}>
            <Text style={[styles.helpTitle, { color: theme.text }]}>
              Need help with billing?
            </Text>
            <Text style={[styles.helpSub, { color: theme.textSecondary }]}>
              Contact VehiCare support
            </Text>
          </View>
          <Icon name="chevron-right" size={18} color={theme.textSecondary} />
        </TouchableOpacity>
      </ScrollView>

      <PaymentModal
        visible={showConfirmModal}
        onClose={() => !isSubmitting && setShowConfirmModal(false)}
        selectedCycle={selectedCycle}
        planName="VehiCare Premium"
        onConfirmPayment={handleConfirmPayment}
        isSubmitting={isSubmitting}
        userEmail={user?.email}
        userName={user?.name}
      />

      <CancelRequestModal
        visible={Boolean(cancelTarget)}
        kind={cancelTarget?.kind}
        referenceNumber={cancelTarget?.payment?.reference_number || ''}
        submitting={cancelSubmitting}
        errorMessage={cancelError}
        onSubmit={handleSubmitCancel}
        onClose={() => {
          if (!cancelSubmitting) {
            setCancelTarget(null);
            setCancelError('');
          }
        }}
      />

      <CustomModal {...modalState} />

      <SubscriptionReceiptModal
        visible={Boolean(activeReceipt)}
        receipt={activeReceipt}
        onClose={() => setActiveReceipt(null)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 48,
  },
  noticeStrip: {
    paddingVertical: 12,
    marginBottom: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  noticeStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 3,
  },
  noticeStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  noticeEyebrow: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 1.4,
    marginBottom: 3,
  },
  noticeTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    marginBottom: 2,
  },
  noticeBody: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    lineHeight: 18,
  },
  cancelActionBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 38,
    marginTop: 10,
    paddingHorizontal: 13,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
  },
  cancelActionText: {
    color: '#EF4444',
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12.5,
  },
  pendingPaymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  pendingPaymentDetails: {
    flex: 1,
    minWidth: 0,
  },
  heroBlock: {
    borderRadius: 22,
    padding: 20,
    marginBottom: 28,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  statusInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  heroEyebrow: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 1.4,
  },
  heroTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 24,
    letterSpacing: -0.5,
  },
  heroDesc: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 20,
  },
  usageBlock: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  usageHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  usageLabel: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  usageValue: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: BRAND,
  },
  usageCaption: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
  },
  section: {
    marginBottom: 28,
  },
  sectionEyebrow: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  sectionHeading: {
    fontFamily: 'Inter_24pt-SemiBold',
    fontSize: 19,
    letterSpacing: -0.3,
    marginBottom: 14,
  },
  hairlineList: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  checkIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  featureTextWrap: {
    flex: 1,
  },
  featureTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    marginBottom: 2,
  },
  featureDesc: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    lineHeight: 17,
  },
  planCardsWrap: {
    gap: 12,
  },
  planRowCard: {
    borderRadius: 20,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  planRowLeft: {
    flex: 1,
  },
  saveEyebrow: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 1.4,
    marginBottom: 3,
  },
  planOptionTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
    marginBottom: 4,
  },
  planOptionPrice: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 22,
    letterSpacing: -0.4,
  },
  planOptionPer: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
  },
  planOptionSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 4,
  },
  selectPill: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
  },
  selectPillText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
  },
  selectPillOrange: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: BRAND,
  },
  selectPillOrangeText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
    color: STUDIO_INK_DARK,
  },
  manageBlock: {
    borderRadius: 20,
    padding: 18,
    gap: 14,
  },
  manageSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
  },
  switchCyclePill: {
    height: 50,
    borderRadius: 999,
    backgroundColor: BRAND,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchCycleText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14,
    color: STUDIO_INK_DARK,
  },
  cancelLinkBtn: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingVertical: 6,
  },
  cancelLinkText: {
    color: '#EF4444',
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  cancelSubBtn: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.45)',
  },
  cancelSubText: {
    color: '#EF4444',
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  receiptInlineBtn: {
    height: 44,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  receiptInlineText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  historyLeft: {
    flex: 1,
  },
  historyRef: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
    marginBottom: 2,
  },
  historyMeta: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
  },
  historyRight: {
    alignItems: 'flex-end',
  },
  receiptLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  historyAmount: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14,
  },
  historyStatus: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 10,
    letterSpacing: 0.8,
  },
  helpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  helpTextWrap: {
    flex: 1,
  },
  helpTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  helpSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 1,
  },
});

export default ManagePlanScreen;
