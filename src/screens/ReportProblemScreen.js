import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';

import apiClient from '../api/apiClient';
import RevMascot from '../components/RevMascot';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { useAuth } from '../context/AuthContext';
import {
  BRAND,
  STUDIO_INK_DARK,
  STUDIO_PAPER,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const PROBLEM_CATEGORIES = [
  { id: 'crash', label: 'Crash / Freeze', icon: 'phonelink-erase' },
  { id: 'diagnosis_error', label: 'Revy Error', icon: 'psychology-alt' },
  { id: 'vehicle_save', label: 'Vehicle Save', icon: 'directions-car' },
  { id: 'auth_issue', label: 'Sign-In Issue', icon: 'lock-person' },
  { id: 'ui_glitch', label: 'Display Glitch', icon: 'visibility-off' },
  { id: 'notification', label: 'Notifications', icon: 'notifications-paused' },
  { id: 'other', label: 'Other Bug', icon: 'bug-report' },
];

const STORAGE_KEY = '@vehicare_problem_reports';

const ReportProblemScreen = ({ navigation }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { user } = useAuth();

  const [category, setCategory] = useState('crash');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [reproductionSteps, setReproductionSteps] = useState('');
  const [screenshotUri, setScreenshotUri] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [ticketId, setTicketId] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);

  const activePillBg = isDark ? STUDIO_PAPER : STUDIO_INK_DARK;
  const activePillText = isDark ? STUDIO_INK_DARK : '#FFFFFF';
  const inputBg = isDark ? '#16161B' : '#F3F4F6';

  const handlePickScreenshot = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        quality: 0.8,
        selectionLimit: 1,
      });

      if (result.didCancel) return;

      const firstAsset = result.assets?.[0];
      if (firstAsset?.uri) {
        setScreenshotUri(firstAsset.uri);
      }
    } catch (err) {
      console.warn('Screenshot picker error:', err);
    }
  };

  const handleRemoveScreenshot = () => {
    setScreenshotUri(null);
  };

  const handleSubmit = async () => {
    setErrorMessage(null);

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const trimmedSteps = reproductionSteps.trim();

    if (!trimmedTitle || trimmedTitle.length < 4) {
      setErrorMessage('Please provide a brief problem title (at least 4 characters).');
      return;
    }

    if (!trimmedDesc || trimmedDesc.length < 10) {
      setErrorMessage('Please describe the problem in detail (at least 10 characters).');
      return;
    }

    if (!trimmedSteps || trimmedSteps.length < 10) {
      setErrorMessage('Please list steps to reproduce the issue (at least 10 characters).');
      return;
    }

    setSubmitting(true);

    const generatedId = `BUG-${Date.now().toString().slice(-6)}`;

    const reportPayload = {
      ticketId: generatedId,
      category,
      title: trimmedTitle,
      description: trimmedDesc,
      reproductionSteps: trimmedSteps,
      hasScreenshot: Boolean(screenshotUri),
      deviceInfo: {
        platform: Platform.OS,
        osVersion: String(Platform.Version),
        appVersion: '1.0.0',
      },
      userEmail: user?.email || 'guest-report',
      reportedAt: new Date().toISOString(),
    };

    try {
      try {
        await apiClient.post('/report-problem', reportPayload);
      } catch (apiErr) {
        console.warn('Backend /report-problem response:', apiErr?.message);
      }

      const existing = await AsyncStorage.getItem(STORAGE_KEY);
      const parsed = existing ? JSON.parse(existing) : [];
      parsed.unshift(reportPayload);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(parsed.slice(0, 50)));

      setTicketId(generatedId);
      setSubmitted(true);
    } catch (err) {
      console.error('Failed to submit problem report:', err);
      setErrorMessage('Unable to submit your bug report right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setTitle('');
    setDescription('');
    setReproductionSteps('');
    setScreenshotUri(null);
    setCategory('crash');
    setSubmitted(false);
    setTicketId(null);
    setErrorMessage(null);
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <SplitScreenHeader
            eyebrow="SUPPORT"
            titleTop="Report a"
            titleBottom="Problem"
            onBack={() => navigation.goBack()}
          />

          {submitted ? (
            <View style={styles.successWrap}>
              <RevMascot pose="clear" size={114} />

              <Text style={[styles.successEyebrow, { color: BRAND }]}>
                TICKET {ticketId}
              </Text>
              <Text style={[styles.successTitle, { color: theme.text }]}>
                Problem Report Logged
              </Text>

              <Text style={[styles.successMessage, { color: theme.textSecondary }]}>
                Thank you for helping us improve VehiCare. Our engineering team reviews
                reported technical issues and diagnostic bugs promptly.
              </Text>

              <View style={styles.successActions}>
                <TouchableOpacity
                  style={styles.primaryPill}
                  activeOpacity={0.85}
                  onPress={() => navigation.goBack()}
                >
                  <Text style={styles.primaryPillText}>Return to Settings</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.secondaryPill, { backgroundColor: inputBg }]}
                  activeOpacity={0.8}
                  onPress={handleReset}
                >
                  <Text style={[styles.secondaryPillText, { color: theme.text }]}>
                    Report Another Issue
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              <Text style={[styles.formIntro, { color: theme.textSecondary }]}>
                Ran into a glitch, freeze, or unexpected behavior? Share the details so we
                can track it down quickly.
              </Text>

              {errorMessage ? (
                <View style={[styles.errorStrip, { backgroundColor: 'rgba(239, 68, 68, 0.08)' }]}>
                  <Icon name="error-outline" size={17} color="#EF4444" style={styles.errorIcon} />
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              ) : null}

              {/* CATEGORY */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
                  PROBLEM CATEGORY *
                </Text>

                <View style={styles.categoryGrid}>
                  {PROBLEM_CATEGORIES.map(cat => {
                    const isSelected = category === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[
                          styles.categoryPill,
                          {
                            backgroundColor: isSelected ? activePillBg : inputBg,
                          },
                        ]}
                        activeOpacity={0.8}
                        onPress={() => setCategory(cat.id)}
                      >
                        <Icon
                          name={cat.icon}
                          size={15}
                          color={isSelected ? activePillText : theme.textSecondary}
                          style={styles.pillIcon}
                        />
                        <Text
                          style={[
                            styles.categoryPillText,
                            { color: isSelected ? activePillText : theme.text },
                          ]}
                        >
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* TITLE */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
                  ISSUE SUMMARY *
                </Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. App closes when uploading sound recording"
                  placeholderTextColor={theme.textSecondary}
                  style={[styles.input, { backgroundColor: inputBg, color: theme.text }]}
                  maxLength={120}
                />
              </View>

              {/* DESCRIPTION */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
                  WHAT HAPPENED? *
                </Text>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Describe the error message or unexpected behavior..."
                  placeholderTextColor={theme.textSecondary}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  style={[styles.textArea, { backgroundColor: inputBg, color: theme.text }]}
                  maxLength={1000}
                />
              </View>

              {/* REPRODUCTION STEPS */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
                  STEPS TO REPRODUCE *
                </Text>
                <TextInput
                  value={reproductionSteps}
                  onChangeText={setReproductionSteps}
                  placeholder={'1. Open Ask Revy\n2. Tap the microphone icon\n3. Tap send and the screen freezes...'}
                  placeholderTextColor={theme.textSecondary}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  style={[styles.textArea, { backgroundColor: inputBg, color: theme.text }]}
                  maxLength={1000}
                />
              </View>

              {/* SCREENSHOT */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
                  SCREENSHOT (OPTIONAL)
                </Text>

                {screenshotUri ? (
                  <View style={[styles.screenshotRow, { backgroundColor: inputBg }]}>
                    <Image source={{ uri: screenshotUri }} style={styles.screenshotThumb} resizeMode="cover" />
                    <View style={styles.screenshotInfo}>
                      <Text style={[styles.screenshotFilename, { color: theme.text }]}>
                        Screenshot attached
                      </Text>
                      <TouchableOpacity onPress={handleRemoveScreenshot} style={styles.removeBtn}>
                        <Icon name="delete-outline" size={15} color="#EF4444" />
                        <Text style={styles.removeBtnText}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[styles.attachStrip, { backgroundColor: inputBg }]}
                    activeOpacity={0.8}
                    onPress={handlePickScreenshot}
                  >
                    <Icon name="add-photo-alternate" size={20} color={BRAND} style={styles.attachIcon} />
                    <Text style={[styles.attachText, { color: theme.text }]}>
                      Attach Screenshot from Gallery
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* PRIVACY NOTICE — Clean Inline Note (No Left-Stripe Box) */}
              <View style={styles.privacyStrip}>
                <Icon name="lock-outline" size={14} color={theme.muted} style={styles.privacyIcon} />
                <Text style={[styles.privacyText, { color: theme.textSecondary }]}>
                  Problem reports never include private Revy transcripts, passwords, or
                  account credentials.
                </Text>
              </View>

              {/* SUBMIT */}
              <TouchableOpacity
                style={[styles.primaryPill, { opacity: submitting ? 0.7 : 1 }]}
                activeOpacity={0.85}
                onPress={handleSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color={STUDIO_INK_DARK} size="small" />
                ) : (
                  <>
                    <Icon name="report" size={17} color={STUDIO_INK_DARK} style={styles.btnIcon} />
                    <Text style={styles.primaryPillText}>Submit Bug Report</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 44,
  },
  formIntro: {
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'Inter_18pt-Regular',
    marginBottom: 22,
  },
  errorStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderLeftWidth: 2,
    borderLeftColor: '#EF4444',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
    marginBottom: 18,
  },
  errorIcon: {
    marginRight: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: '#EF4444',
    fontFamily: 'Inter_18pt-Medium',
  },
  fieldGroup: {
    marginBottom: 22,
  },
  sectionEyebrow: {
    fontSize: 11,
    letterSpacing: 1.4,
    fontFamily: 'Inter_18pt-SemiBold',
    marginBottom: 10,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  pillIcon: {
    marginRight: 6,
  },
  categoryPillText: {
    fontSize: 13,
    fontFamily: 'Inter_18pt-SemiBold',
  },
  input: {
    height: 52,
    borderRadius: 16,
    paddingHorizontal: 16,
    fontSize: 14,
    fontFamily: 'Inter_18pt-Regular',
  },
  textArea: {
    minHeight: 104,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'Inter_18pt-Regular',
  },
  attachStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 54,
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  attachIcon: {
    marginRight: 10,
  },
  attachText: {
    fontSize: 14,
    fontFamily: 'Inter_18pt-SemiBold',
  },
  screenshotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
  },
  screenshotThumb: {
    width: 56,
    height: 56,
    borderRadius: 12,
    marginRight: 12,
  },
  screenshotInfo: {
    flex: 1,
  },
  screenshotFilename: {
    fontSize: 14,
    fontFamily: 'Inter_18pt-SemiBold',
    marginBottom: 4,
  },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  removeBtnText: {
    fontSize: 12,
    color: '#EF4444',
    fontFamily: 'Inter_18pt-SemiBold',
  },
  privacyStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 4,
    marginBottom: 22,
  },
  privacyIcon: {
    marginRight: 8,
    marginTop: 2,
  },
  privacyText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: 'Inter_18pt-Regular',
  },
  primaryPill: {
    height: 54,
    borderRadius: 999,
    backgroundColor: BRAND,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  btnIcon: {
    marginRight: 8,
  },
  primaryPillText: {
    color: STUDIO_INK_DARK,
    fontSize: 15,
    fontFamily: 'Inter_18pt-Bold',
  },
  secondaryPill: {
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  secondaryPillText: {
    fontSize: 14,
    fontFamily: 'Inter_18pt-SemiBold',
  },
  successWrap: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 20,
  },
  successEyebrow: {
    fontSize: 11,
    letterSpacing: 1.8,
    fontFamily: 'Inter_18pt-Bold',
    marginTop: 14,
    marginBottom: 6,
  },
  successTitle: {
    fontSize: 26,
    fontFamily: 'Inter_24pt-Bold',
    letterSpacing: -0.5,
    textAlign: 'center',
    marginBottom: 10,
  },
  successMessage: {
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'Inter_18pt-Regular',
    textAlign: 'center',
    marginBottom: 28,
    paddingHorizontal: 12,
  },
  successActions: {
    width: '100%',
    gap: 10,
  },
});

export default ReportProblemScreen;
