import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { acceptCurrentLegalVersions } from '../api/legalApi';
import CustomModal from '../components/CustomModal';
import RevMascot from '../components/RevMascot';
import { LEGAL_VERSIONS } from '../data/legalDocuments';
import useCustomModal from '../hooks/useCustomModal';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { getErrorMessage } from '../utils/networkError';

const LegalConsentUpdateScreen = ({
  navigation,
  onAccepted,
  currentVersions,
  versionMismatch = false,
  onRetry,
  onLogout,
  statusError = false,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { modalState, showModal } = useCustomModal();
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!checked || saving || versionMismatch || statusError) return;
    setSaving(true);
    try {
      await acceptCurrentLegalVersions({
        termsVersion: LEGAL_VERSIONS.terms,
        privacyVersion: LEGAL_VERSIONS.privacy,
      });
      onAccepted?.();
    } catch (error) {
      const message = getErrorMessage(
        error,
        'We could not save your acceptance. Please check your connection and try again.',
      );
      showModal({
        title: 'Could not save acceptance',
        message,
        type: 'error',
        primaryLabel: 'OK',
      });
    } finally {
      setSaving(false);
    }
  };

  const displayedTermsVersion = statusError
    ? 'Unavailable'
    : currentVersions?.terms_version || LEGAL_VERSIONS.terms;
  const displayedPrivacyVersion = statusError
    ? 'Unavailable'
    : currentVersions?.privacy_version || LEGAL_VERSIONS.privacy;

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <RevMascot pose="clear" size={76} style={{ marginBottom: 18 }} />

        <Text style={[styles.eyebrow, { color: BRAND }]}>VEHICARE POLICIES</Text>
        <Text style={[styles.titleLight, { color: theme.textSecondary }]}>
          Review updated
        </Text>
        <Text style={[styles.titleBold, { color: theme.text }]}>
          policy documents
        </Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>
          To continue using your account, review our Terms and Conditions and Privacy Policy. VehiCare logs each accepted version.
        </Text>

        <View
          style={[
            styles.versionStrip,
            { borderTopColor: theme.border, borderBottomColor: theme.border },
          ]}
        >
          <View style={styles.versionRow}>
            <Text style={[styles.versionLabel, { color: theme.textSecondary }]}>
              Terms and Conditions
            </Text>
            <Text style={[styles.versionValue, { color: theme.text }]}>
              v{displayedTermsVersion}
            </Text>
          </View>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <View style={styles.versionRow}>
            <Text style={[styles.versionLabel, { color: theme.textSecondary }]}>
              Privacy Policy
            </Text>
            <Text style={[styles.versionValue, { color: theme.text }]}>
              v{displayedPrivacyVersion}
            </Text>
          </View>
        </View>

        {statusError ? (
          <View style={[styles.notice, { backgroundColor: theme.surface }]}>
            <Text style={[styles.noticeText, { color: theme.textSecondary }]}>
              We could not check your current acceptance. Reconnect and try again.
            </Text>
            <TouchableOpacity
              onPress={onRetry}
              style={[styles.noticeButton, { backgroundColor: BRAND }]}
            >
              <Text style={styles.noticeBtnText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : versionMismatch ? (
          <View style={[styles.notice, { backgroundColor: theme.surface }]}>
            <Text style={[styles.noticeText, { color: theme.textSecondary }]}>
              The server has newer policy versions than this app can display. Please update VehiCare before accepting.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.linksRow}>
              <TouchableOpacity
                style={[styles.linkRow, { borderBottomColor: theme.border }]}
                onPress={() => navigation.navigate('Terms')}
                accessibilityRole="link"
              >
                <Text style={[styles.linkText, { color: theme.text }]}>
                  Read Terms and Conditions
                </Text>
                <Icon name="open-in-new" size={16} color={BRAND} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.linkRow, { borderBottomColor: theme.border }]}
                onPress={() => navigation.navigate('Privacy')}
                accessibilityRole="link"
              >
                <Text style={[styles.linkText, { color: theme.text }]}>
                  Read Privacy Policy
                </Text>
                <Icon name="open-in-new" size={16} color={BRAND} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.checkRow}
              onPress={() => setChecked((v) => !v)}
              activeOpacity={0.8}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              accessibilityLabel="I have read and agree to the Terms and Conditions and acknowledge the Privacy Policy"
            >
              <View
                style={[
                  styles.checkbox,
                  {
                    borderColor: checked ? BRAND : theme.muted,
                    backgroundColor: checked ? BRAND : 'transparent',
                  },
                ]}
              >
                {checked ? (
                  <Icon name="check" size={15} color={STUDIO_INK_DARK} />
                ) : null}
              </View>
              <Text style={[styles.checkText, { color: theme.textSecondary }]}>
                I have read and agree to the Terms and Conditions and acknowledge the Privacy Policy.
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.continueButton,
                { backgroundColor: checked ? BRAND : theme.subtleFill },
              ]}
              onPress={submit}
              disabled={!checked || saving}
              accessibilityRole="button"
            >
              {saving ? (
                <ActivityIndicator color={STUDIO_INK_DARK} />
              ) : (
                <Text
                  style={[
                    styles.continueText,
                    { color: checked ? STUDIO_INK_DARK : theme.muted },
                  ]}
                >
                  Accept and continue
                </Text>
              )}
            </TouchableOpacity>
          </>
        )}

        <TouchableOpacity style={styles.logoutButton} onPress={onLogout}>
          <Text style={[styles.logoutText, { color: theme.muted }]}>
            Sign out
          </Text>
        </TouchableOpacity>
      </ScrollView>
      <CustomModal {...modalState} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    padding: 24,
    paddingBottom: 42,
    flexGrow: 1,
    justifyContent: 'center',
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10.5,
    letterSpacing: 1.3,
    marginBottom: 8,
  },
  titleLight: {
    fontFamily: 'Inter_24pt-Light',
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.9,
  },
  titleBold: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -1,
  },
  body: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 10,
  },
  versionStrip: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginTop: 22,
  },
  versionRow: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  versionLabel: { fontFamily: 'Inter_18pt-Regular', fontSize: 13.5 },
  versionValue: { fontFamily: 'Inter_18pt-SemiBold', fontSize: 13.5 },
  divider: { height: StyleSheet.hairlineWidth },
  linksRow: { marginTop: 12 },
  linkRow: {
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkText: { fontFamily: 'Inter_18pt-Medium', fontSize: 14 },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    marginTop: 22,
    paddingVertical: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkText: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
  },
  continueButton: {
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  continueText: { fontFamily: 'Inter_18pt-Bold', fontSize: 14.5 },
  notice: { marginTop: 22, borderRadius: 18, padding: 16 },
  noticeText: { fontFamily: 'Inter_18pt-Regular', fontSize: 13.5, lineHeight: 20 },
  noticeButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 18,
    height: 40,
    borderRadius: 999,
    justifyContent: 'center',
    marginTop: 14,
  },
  noticeBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13.5,
    color: STUDIO_INK_DARK,
  },
  logoutButton: { alignSelf: 'center', padding: 14, marginTop: 10 },
  logoutText: { fontFamily: 'Inter_18pt-Medium', fontSize: 13.5 },
});

export default LegalConsentUpdateScreen;
