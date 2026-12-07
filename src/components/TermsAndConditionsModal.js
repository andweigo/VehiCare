import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const TermsAndConditionsModal = ({
  visible,
  onClose,
  onAgree,
  showAgreeButton = true,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);

  const sheetBg = isDark ? '#141419' : '#FFFFFF';
  const surfaceBg = isDark ? '#1E1E25' : '#F3F4F6';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.overlay,
          { backgroundColor: theme.modalOverlay || 'rgba(0,0,0,0.72)' },
        ]}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View
          style={[
            styles.modalContainer,
            {
              backgroundColor: sheetBg,
              borderTopColor: theme.border,
              paddingBottom: safeBottomPadding,
            },
          ]}
        >
          <View
            style={[
              styles.handle,
              {
                backgroundColor: isDark
                  ? 'rgba(255,255,255,0.18)'
                  : 'rgba(16,16,20,0.14)',
              },
            ]}
          />

          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View>
              <Text style={[styles.eyebrow, { color: BRAND }]}>LEGAL</Text>
              <Text style={[styles.headerTitle, { color: theme.text }]}>
                Terms & Conditions
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: surfaceBg }]}
              onPress={onClose}
              activeOpacity={0.75}
            >
              <Icon name="close" size={18} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <Text style={[styles.lastUpdated, { color: theme.textSecondary }]}>
              Last Updated: August 2026
            </Text>

            <Text style={[styles.intro, { color: theme.textSecondary }]}>
              Welcome to VehiCare. By creating an account or using the VehiCare
              application, you agree to these Terms and Conditions. Please read
              them carefully before using our services.
            </Text>

            <Section title="1. Acceptance of Terms">
              <Text style={[styles.paragraph, { color: theme.textSecondary }]}>
                By accessing or using VehiCare, you acknowledge that you have
                read, understood, and agree to be bound by these Terms and
                Conditions.
              </Text>
              <Text style={[styles.paragraph, { color: theme.textSecondary }]}>
                If you do not agree with these terms, please do not create an
                account or use features that require acceptance of these terms.
              </Text>
            </Section>

            <Section title="2. About VehiCare">
              <Text style={[styles.paragraph, { color: theme.textSecondary }]}>
                VehiCare is an intelligent multi-vehicle diagnostics and repair
                assistance application designed to help vehicle owners understand
                possible vehicle problems and maintenance needs.
              </Text>
              <Text style={[styles.paragraph, { color: theme.textSecondary }]}>
                VehiCare may provide:
              </Text>
              <Bullet text="Vehicle profile management" />
              <Bullet text="Vehicle maintenance reminders" />
              <Bullet text="Revy AI-assisted vehicle diagnosis" />
              <Bullet text="Troubleshooting suggestions" />
              <Bullet text="Possible causes of reported vehicle problems" />
              <Bullet text="General repair and maintenance information" />
              <Bullet text="Estimated repair cost information" />
              <Bullet text="Recommendations for professional assistance when appropriate" />
              <Text style={[styles.paragraph, { color: theme.textSecondary }]}>
                VehiCare is intended as an assistance and information tool and is
                not a replacement for a qualified mechanic, automotive
                technician, electrician, or other professional.
              </Text>
            </Section>

            <Section title="3. User Account">
              <Text style={[styles.paragraph, { color: theme.textSecondary }]}>
                Some VehiCare features require you to create an account. When
                creating an account, you agree to:
              </Text>
              <Bullet text="Provide accurate information." />
              <Bullet text="Use your own account credentials." />
              <Bullet text="Keep your account information secure." />
              <Bullet text="Not impersonate another person." />
              <Bullet text="Not attempt to access another user's account." />
              <Bullet text="Notify VehiCare support if you believe your account has been compromised." />
              <Text style={[styles.paragraph, { color: theme.textSecondary }]}>
                Each email address may only be associated with one VehiCare
                account.
              </Text>
            </Section>

            <Section title="4. Guest Access">
              <Text style={[styles.paragraph, { color: theme.textSecondary }]}>
                VehiCare may allow users to access certain features without
                creating an account. Guest users may have limited access to Revy
                consultations, vehicle profile storage, and select features.
              </Text>
              <Text style={[styles.paragraph, { color: theme.textSecondary }]}>
                If a guest user creates an account, locally stored vehicle
                information may be transferred to their authenticated account
                when applicable.
              </Text>
            </Section>

            <Section title="5. Vehicle Information">
              <Text style={[styles.paragraph, { color: theme.textSecondary }]}>
                Users may create and manage vehicle profiles including vehicle
                type, brand, model, year, VIN, and custom vehicle details. You
                are responsible for ensuring that the information you provide is
                reasonably accurate.
              </Text>
            </Section>

            <Section title="6. AI Diagnosis and Recommendations">
              <Text style={[styles.paragraph, { color: theme.textSecondary }]}>
                VehiCare uses Revy to analyze user-provided details and generate
                possible explanations, troubleshooting suggestions, and
                maintenance recommendations.
              </Text>

              <View style={[styles.warningStrip, { backgroundColor: surfaceBg }]}>
                <Text style={[styles.warningText, { color: BRAND }]}>
                  AI-generated information may be incomplete, inaccurate, or
                  unsuitable for a particular vehicle or situation.
                </Text>
              </View>

              <Text style={[styles.paragraph, { color: theme.textSecondary }]}>
                Do not rely solely on VehiCare when dealing with brake failures,
                steering problems, electrical hazards, fuel system leaks, or
                serious mechanical damage. Always consult a qualified
                professional when safety is affected.
              </Text>
            </Section>

            <View style={[styles.bottomNotice, { backgroundColor: surfaceBg }]}>
              <Icon name="verified-user" size={18} color={BRAND} style={styles.noticeIcon} />
              <Text style={[styles.bottomNoticeText, { color: theme.textSecondary }]}>
                By selecting "I Agree" and creating an account, you confirm that
                you accept these Terms and Conditions.
              </Text>
            </View>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            {showAgreeButton ? (
              <TouchableOpacity
                style={styles.agreeButton}
                onPress={onAgree}
                activeOpacity={0.85}
              >
                <Text style={styles.agreeText}>I Agree</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={[
                styles.closeFooterButton,
                !showAgreeButton && styles.closeFooterButtonFull,
                { backgroundColor: surfaceBg },
              ]}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={[styles.closeText, { color: theme.text }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const Section = ({ title, children }) => {
  const { theme } = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
      {children}
    </View>
  );
};

const Bullet = ({ text }) => {
  const { theme } = useTheme();
  return (
    <View style={styles.bulletRow}>
      <View style={styles.bullet} />
      <Text style={[styles.bulletText, { color: theme.textSecondary }]}>{text}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  modalContainer: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    height: '86%',
    overflow: 'hidden',
    paddingTop: 10,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.5,
    fontFamily: 'Inter_18pt-Bold',
    marginBottom: 2,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Inter_24pt-Bold',
    letterSpacing: -0.3,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
  },
  lastUpdated: {
    fontSize: 12,
    marginBottom: 14,
    fontFamily: 'Inter_18pt-Regular',
  },
  intro: {
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 24,
    fontFamily: 'Inter_18pt-Regular',
  },
  section: {
    marginBottom: 22,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: 'Inter_18pt-Bold',
    marginBottom: 8,
  },
  paragraph: {
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 10,
    fontFamily: 'Inter_18pt-Regular',
  },
  warningStrip: {
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 13,
    marginBottom: 12,
  },
  warningText: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Inter_18pt-Medium',
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 7,
    paddingLeft: 4,
  },
  bullet: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: BRAND,
    marginTop: 8,
    marginRight: 10,
  },
  bulletText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'Inter_18pt-Regular',
  },
  bottomNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 4,
  },
  noticeIcon: {
    marginRight: 10,
    marginTop: 1,
  },
  bottomNoticeText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Inter_18pt-Regular',
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  agreeButton: {
    flex: 1,
    height: 50,
    borderRadius: 999,
    backgroundColor: BRAND,
    alignItems: 'center',
    justifyContent: 'center',
  },
  agreeText: {
    color: STUDIO_INK_DARK,
    fontSize: 15,
    fontFamily: 'Inter_18pt-Bold',
  },
  closeFooterButton: {
    width: 108,
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeFooterButtonFull: {
    flex: 1,
    width: undefined,
  },
  closeText: {
    fontSize: 14,
    fontFamily: 'Inter_18pt-SemiBold',
  },
});

export default TermsAndConditionsModal;
