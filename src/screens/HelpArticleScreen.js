import React, { useMemo } from 'react';
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { useAuth } from '../context/AuthContext';
import { HELP_RESOURCES } from '../data/helpResources';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const HelpArticleScreen = ({ navigation, route }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { isAuthenticated } = useAuth();
  const articleId = route?.params?.articleId;

  const article = useMemo(
    () =>
      HELP_RESOURCES.find((item) => item.id === articleId) || HELP_RESOURCES[0],
    [articleId],
  );

  const handleAction = () => {
    if (article?.actionScreen && navigation) {
      // Auth-only routes are not registered in the authenticated navigator
      if (isAuthenticated && (article.actionScreen === 'Register' || article.actionScreen === 'ForgotPassword')) {
        navigation.navigate('Profile');
        return;
      }
      navigation.navigate(article.actionScreen);
    } else {
      navigation.goBack();
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          topLabel={article.categoryTitle}
          bottomLabel={article.title}
          compact
        />

        <Text style={[styles.readMeta, { color: theme.muted }]}>
          {article.readTime}
        </Text>

        <Text style={[styles.summaryText, { color: theme.textSecondary }]}>
          {article.summary}
        </Text>

        {article.sections?.map((sec, secIdx) => (
          <View
            key={secIdx}
            style={[styles.sectionBlock, { borderTopColor: theme.border }]}
          >
            {sec.heading ? (
              <Text style={[styles.sectionHeading, { color: theme.text }]}>
                {sec.heading}
              </Text>
            ) : null}

            {sec.text ? (
              <Text style={[styles.bodyText, { color: theme.textSecondary }]}>
                {sec.text}
              </Text>
            ) : null}

            {sec.bullets?.map((bullet, bIdx) => (
              <View key={bIdx} style={styles.bulletRow}>
                <View style={[styles.dot, { backgroundColor: BRAND }]} />
                <Text
                  style={[styles.bulletText, { color: theme.textSecondary }]}
                >
                  {bullet}
                </Text>
              </View>
            ))}

            {sec.tip ? (
              <View
                style={[
                  styles.calloutStrip,
                  {
                    backgroundColor: theme.surface,
                    borderLeftColor: BRAND,
                  },
                ]}
              >
                <Text style={[styles.calloutLabel, { color: BRAND }]}>
                  PRO TIP
                </Text>
                <Text style={[styles.calloutText, { color: theme.text }]}>
                  {sec.tip}
                </Text>
              </View>
            ) : null}

            {sec.warning ? (
              <View
                style={[
                  styles.calloutStrip,
                  {
                    backgroundColor: 'rgba(239, 68, 68, 0.09)',
                    borderLeftColor: '#EF4444',
                  },
                ]}
              >
                <Text style={[styles.calloutLabel, { color: '#EF4444' }]}>
                  IMPORTANT
                </Text>
                <Text style={[styles.calloutText, { color: theme.text }]}>
                  {sec.warning}
                </Text>
              </View>
            ) : null}
          </View>
        ))}

        <View style={styles.bottomActions}>
          {article.actionLabel && article.actionScreen ? (
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: BRAND }]}
              activeOpacity={0.86}
              onPress={handleAction}
            >
              <Text style={styles.primaryBtnText}>{article.actionLabel}</Text>
              <Icon name="arrow-forward" size={17} color={STUDIO_INK_DARK} />
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={[styles.secondaryBtn, { backgroundColor: theme.surface }]}
            activeOpacity={0.8}
            onPress={() => navigation.goBack()}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.text }]}>
              Back to Help & Support
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 48,
  },
  readMeta: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
    marginBottom: 10,
  },
  summaryText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 15,
    lineHeight: 23,
    marginBottom: 22,
  },
  sectionBlock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 18,
    marginBottom: 20,
  },
  sectionHeading: {
    fontFamily: 'Inter_24pt-SemiBold',
    fontSize: 18,
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  bodyText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 10,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
    gap: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 8,
  },
  bulletText: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 21,
  },
  calloutStrip: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 12,
  },
  calloutLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 4,
  },
  calloutText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
  },
  bottomActions: {
    marginTop: 12,
    gap: 10,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: STUDIO_INK_DARK,
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
  },
  secondaryBtn: {
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
});

export default HelpArticleScreen;
