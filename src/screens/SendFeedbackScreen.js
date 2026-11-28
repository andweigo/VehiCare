import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';

import apiClient from '../api/apiClient';
import RevMascot from '../components/RevMascot';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { useAuth } from '../context/AuthContext';
import {
  BRAND,
  STUDIO_INK_DARK,
  STUDIO_LIME,
  STUDIO_PAPER,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const FEEDBACK_CATEGORIES = [
  { id: 'general', label: 'General', icon: 'chat' },
  { id: 'feature', label: 'Feature Request', icon: 'auto-awesome' },
  { id: 'accuracy', label: 'Revy Accuracy', icon: 'psychology' },
  { id: 'usability', label: 'Usability', icon: 'touch-app' },
  { id: 'performance', label: 'Performance', icon: 'speed' },
  { id: 'other', label: 'Other', icon: 'more-horiz' },
];

const STORAGE_KEY = '@vehicare_feedback_submissions';

const SendFeedbackScreen = ({ navigation }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { user } = useAuth();

  const [category, setCategory] = useState('general');
  const [rating, setRating] = useState(5);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const activePillBg = isDark ? STUDIO_PAPER : STUDIO_INK_DARK;
  const activePillText = isDark ? STUDIO_INK_DARK : '#FFFFFF';
  const inputBg = isDark ? '#16161B' : '#F3F4F6';

  const handleSubmit = async () => {
    setErrorMessage(null);

    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();

    if (!trimmedSubject || trimmedSubject.length < 3) {
      setErrorMessage('Please enter a subject (at least 3 characters).');
      return;
    }

    if (!trimmedMessage || trimmedMessage.length < 10) {
      setErrorMessage('Please enter your feedback message (at least 10 characters).');
      return;
    }

    setSubmitting(true);

    const feedbackPayload = {
      id: `fb_${Date.now()}`,
      category,
      rating,
      subject: trimmedSubject,
      message: trimmedMessage,
      email: email.trim() || user?.email || 'anonymous',
      userId: user?.id || null,
      submittedAt: new Date().toISOString(),
    };

    try {
      try {
        await apiClient.post('/feedback', feedbackPayload);
      } catch {
        // Keep an offline copy when the backend cannot be reached.
      }

      const existing = await AsyncStorage.getItem(STORAGE_KEY);
      const parsed = existing ? JSON.parse(existing) : [];
      parsed.unshift(feedbackPayload);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(parsed.slice(0, 50)));

      setSubmitted(true);
    } catch (err) {
      console.error('Failed to submit feedback:', err);
      setErrorMessage('Unable to submit feedback right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubject('');
    setMessage('');
    setCategory('general');
    setRating(5);
    setSubmitted(false);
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
            titleTop="Send"
            titleBottom="Feedback"
            onBack={() => navigation.goBack()}
          />

          {submitted ? (
            <View style={styles.successWrap}>
              <RevMascot pose="clear" size={118} />

              <Text style={[styles.successEyebrow, { color: STUDIO_LIME }]}>
                RECEIVED
              </Text>
              <Text style={[styles.successTitle, { color: theme.text }]}>
                Thanks for sharing
              </Text>

              <Text style={[styles.successMessage, { color: theme.textSecondary }]}>
                Your notes help us sharpen Revy's diagnostics, maintenance tracking,
                and everyday garage experience.
              </Text>

              <View style={styles.successActions}>
                <TouchableOpacity
                  style={styles.primaryPill}
                  activeOpacity={0.85}
                  onPress={() => navigation.goBack()}
                >
                  <Text style={styles.primaryPillText}>Done</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.secondaryPill, { backgroundColor: inputBg }]}
                  activeOpacity={0.8}
                  onPress={handleReset}
                >
                  <Text style={[styles.secondaryPillText, { color: theme.text }]}>
                    Send Another Response
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              <Text style={[styles.formIntro, { color: theme.textSecondary }]}>
                Have an idea or thought on how we can improve VehiCare? We'd love to hear it.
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
                  CATEGORY
                </Text>

                <View style={styles.categoryGrid}>
                  {FEEDBACK_CATEGORIES.map(cat => {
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

              {/* RATING */}
              <View style={[styles.fieldGroup, styles.ratingBlock, { borderColor: theme.border }]}>
                <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
                  EXPERIENCE
                </Text>

                <View style={styles.ratingRow}>
                  <View style={styles.starsWrap}>
                    {[1, 2, 3, 4, 5].map(star => (
                      <TouchableOpacity
                        key={star}
                        activeOpacity={0.7}
                        onPress={() => setRating(star)}
                        style={styles.starTouch}
                      >
                        <Icon
                          name={star <= rating ? 'star' : 'star-border'}
                          size={30}
                          color={star <= rating ? BRAND : theme.textSecondary}
                        />
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Text style={[styles.ratingLabel, { color: theme.text }]}>
                    {rating === 5
                      ? 'Excellent'
                      : rating === 4
                      ? 'Good'
                      : rating === 3
                      ? 'Average'
                      : rating === 2
                      ? 'Needs work'
                      : 'Poor'}
                  </Text>
                </View>
              </View>

              {/* SUBJECT */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
                  SUBJECT *
                </Text>
                <TextInput
                  value={subject}
                  onChangeText={setSubject}
                  placeholder="e.g. Diagnostic accuracy for motorcycles"
                  placeholderTextColor={theme.textSecondary}
                  style={[styles.input, { backgroundColor: inputBg, color: theme.text }]}
                  maxLength={100}
                />
              </View>

              {/* MESSAGE */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text style={[styles.sectionEyebrow, { color: theme.textSecondary, marginBottom: 0 }]}>
                    YOUR MESSAGE *
                  </Text>
                  <Text style={[styles.charCount, { color: theme.textSecondary }]}>
                    {message.length} / 1000
                  </Text>
                </View>
                <TextInput
                  value={message}
                  onChangeText={setMessage}
                  placeholder="Tell us what worked well or how we can make VehiCare better..."
                  placeholderTextColor={theme.textSecondary}
                  multiline
                  numberOfLines={5}
                  textAlignVertical="top"
                  style={[styles.textArea, { backgroundColor: inputBg, color: theme.text }]}
                  maxLength={1000}
                />
              </View>

              {/* EMAIL */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
                  CONTACT EMAIL (OPTIONAL)
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="your.email@example.com"
                  placeholderTextColor={theme.textSecondary}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={[styles.input, { backgroundColor: inputBg, color: theme.text }]}
                />
              </View>

              {/* SUBMIT */}
              <TouchableOpacity
                style={[styles.primaryPill, { opacity: submitting ? 0.7 : 1, marginTop: 8 }]}
                activeOpacity={0.85}
                onPress={handleSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color={STUDIO_INK_DARK} size="small" />
                ) : (
                  <>
                    <Icon name="send" size={17} color={STUDIO_INK_DARK} style={styles.btnIcon} />
                    <Text style={styles.primaryPillText}>Submit Feedback</Text>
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
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  charCount: {
    fontSize: 12,
    fontFamily: 'Inter_18pt-Regular',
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
  ratingBlock: {
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  starsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  starTouch: {
    padding: 2,
  },
  ratingLabel: {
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
    minHeight: 124,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 14,
    lineHeight: 20,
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

export default SendFeedbackScreen;
