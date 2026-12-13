import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutAnimation,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CustomModal from '../components/CustomModal';
import RevMascot from '../components/RevMascot';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { HELP_RESOURCES } from '../data/helpResources';
import useCustomModal from '../hooks/useCustomModal';
import { BRAND, STUDIO_CYAN, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const TOPIC_TILES = [
  {
    key: 'getting_started',
    title: 'Getting started',
    desc: 'VehiCare basics',
    icon: 'auto-awesome',
    accent: BRAND,
    tint: 'rgba(255, 93, 46, 0.15)',
    articleId: 'getting_started_overview',
  },
  {
    key: 'vehicle_setup',
    title: 'Vehicle setup',
    desc: 'Garage profiles',
    icon: 'directions-car',
    accent: STUDIO_LIME,
    tint: 'rgba(200, 245, 80, 0.15)',
    articleId: 'add_vehicle_guide',
  },
  {
    key: 'ai_diagnostics',
    title: 'AI diagnostics',
    desc: 'How Revy works',
    icon: 'qr-code-scanner',
    accent: STUDIO_CYAN,
    tint: 'rgba(103, 213, 232, 0.15)',
    articleId: 'start_diagnosis_guide',
  },
  {
    key: 'maintenance',
    title: 'Maintenance',
    desc: 'Schedules & logs',
    icon: 'build',
    accent: '#9D8DFF',
    tint: 'rgba(157, 141, 255, 0.15)',
    articleId: 'maintenance_schedules_guide',
  },
];

const FAQ_ITEMS = [
  {
    id: '01',
    q: 'How do I add a vehicle?',
    a: 'Open Your Vehicles from the Home dashboard or the sidebar drawer, then tap + Add in the top right corner.',
  },
  {
    id: '02',
    q: 'How does VehiCare diagnose problems?',
    a: 'Revy analyzes your reported symptoms, photos, engine sounds, and short videos alongside your vehicle profile to prioritize likely causes and safe checks.',
  },
  {
    id: '03',
    q: 'Can I use VehiCare without an account?',
    a: 'Yes — Guest Mode lets you try core features immediately, while signing in syncs your garage, diagnostic logs, and maintenance history.',
  },
  {
    id: '04',
    q: 'How many vehicles can I add?',
    a: 'Free accounts track 1 active vehicle, while Premium Garage supports up to 5 vehicle profiles across cars, motorcycles, and bicycles.',
  },
  {
    id: '05',
    q: 'What is included in Premium?',
    a: 'Up to 5 vehicles, the largest monthly Revy allowance, higher photo/audio/video limits, and full maintenance tracking. Manage Plan shows the current numbers.',
  },
  {
    id: '06',
    q: 'How accurate is the AI diagnosis?',
    a: 'Revy provides structured mechanical guidance to narrow down causes, but safety-critical brake, steering, fuel, or electrical repairs should always be verified by a certified mechanic.',
  },
];

const HelpSupportScreen = ({ navigation }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { modalState, showModal } = useCustomModal();
  const [query, setQuery] = useState('');
  const [openFaqId, setOpenFaqId] = useState('01');
  const [faq, setFaq] = useState(FAQ_ITEMS);

  useEffect(() => {
    if (!query.trim()) {
      setFaq(FAQ_ITEMS);
      return;
    }
    const q = query.trim().toLowerCase();
    setFaq(
      FAQ_ITEMS.filter(
        item => item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q),
      ),
    );
  }, [query]);

  const toggleFaq = useCallback(id => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenFaqId(prev => (prev === id ? null : id));
  }, []);

  const filteredResources = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.trim().toLowerCase();
    return HELP_RESOURCES.filter(
      r =>
        r.title.toLowerCase().includes(q) ||
        (r.summary && r.summary.toLowerCase().includes(q)),
    ).slice(0, 4);
  }, [query]);

  const onTopicPress = useCallback(
    tile => {
      if (tile.articleId && navigation) {
        navigation.navigate('HelpArticle', { articleId: tile.articleId });
        return;
      }
      showModal({
        title: tile.title,
        message: tile.desc,
        type: 'info',
        primaryLabel: 'OK',
      });
    },
    [navigation, showModal],
  );

  const showSkeleton = useScreenSkeleton(false, 'HelpSupport');

  if (showSkeleton) {
    return (
      <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: theme.background }]}>
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={theme.background}
        />
        <SkeletonLoader variant="helpSupport" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: theme.background }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          topLabel="Help &"
          bottomLabel="support"
          rightContent={
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => navigation.navigate('AskVehiCare')}
            >
              <Text style={[styles.askRevLink, { color: BRAND }]}>Ask Revy</Text>
            </TouchableOpacity>
          }
        />

        {/* Borderless Filled Pill Search */}
        <View style={[styles.searchPill, { backgroundColor: theme.surface }]}>
          <Icon name="search" size={18} color={theme.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search help topics..."
            placeholderTextColor={theme.muted}
            style={[styles.searchInput, { color: theme.text }]}
            returnKeyType="search"
            underlineColorAndroid="transparent"
          />
          {query.length > 0 ? (
            <TouchableOpacity onPress={() => setQuery('')} activeOpacity={0.7}>
              <Icon name="close" size={17} color={theme.textSecondary} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Borderless 2x2 Topic Tiles */}
        <View style={styles.topicGrid}>
          {TOPIC_TILES.map(tile => (
            <TouchableOpacity
              key={tile.key}
              style={[styles.topicTile, { backgroundColor: theme.surface }]}
              activeOpacity={0.82}
              onPress={() => onTopicPress(tile)}
            >
              <View style={[styles.topicIconCircle, { backgroundColor: tile.tint }]}>
                <Icon
                  name={tile.icon}
                  size={17}
                  color={isDark ? tile.accent : BRAND}
                />
              </View>
              <Text style={[styles.topicTitle, { color: theme.text }]} numberOfLines={1}>
                {tile.title}
              </Text>
              <Text style={[styles.topicDesc, { color: theme.textSecondary }]} numberOfLines={1}>
                {tile.desc}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Matching Articles When Searching */}
        {filteredResources.length > 0 ? (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
              Matching guides
            </Text>
            <View
              style={[
                styles.hairlineList,
                { borderTopColor: theme.border, borderBottomColor: theme.border },
              ]}
            >
              {filteredResources.map((res, idx) => (
                <TouchableOpacity
                  key={res.id}
                  activeOpacity={0.75}
                  onPress={() => navigation.navigate('HelpArticle', { articleId: res.id })}
                  style={[
                    styles.articleRow,
                    idx < filteredResources.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: theme.border,
                    },
                  ]}
                >
                  <Text style={[styles.articleTitle, { color: theme.text }]} numberOfLines={1}>
                    {res.title}
                  </Text>
                  <Icon name="chevron-right" size={18} color={theme.muted} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null}

        {/* Numbered Hairline FAQ Accordion */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
            Frequently asked questions
          </Text>
          <View
            style={[
              styles.hairlineList,
              { borderTopColor: theme.border, borderBottomColor: theme.border },
            ]}
          >
            {faq.length === 0 ? (
              <Text style={[styles.emptyFaq, { color: theme.textSecondary }]}>
                No matching questions found.
              </Text>
            ) : (
              faq.map((item, idx) => {
                const open = openFaqId === item.id;
                const isLast = idx === faq.length - 1;
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.faqRow,
                      !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border },
                    ]}
                  >
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() => toggleFaq(item.id)}
                      style={styles.faqHeader}
                    >
                      <View style={styles.faqLeft}>
                        <Text style={[styles.faqNum, { color: BRAND }]}>{item.id}</Text>
                        <Text style={[styles.faqQuestion, { color: theme.text }]}>{item.q}</Text>
                      </View>
                      <Text style={[styles.faqPlus, { color: theme.textSecondary }]}>
                        {open ? '−' : '+'}
                      </Text>
                    </TouchableOpacity>
                    {open ? (
                      <Text style={[styles.faqAnswer, { color: theme.textSecondary }]}>
                        {item.a}
                      </Text>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>
        </View>

        {/* Direct Support Shortcuts */}
        <View
          style={[
            styles.hairlineList,
            {
              borderTopColor: theme.border,
              borderBottomColor: theme.border,
              marginBottom: 20,
            },
          ]}
        >
          <TouchableOpacity
            style={[styles.articleRow, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }]}
            activeOpacity={0.75}
            onPress={() => navigation.navigate('SendFeedback')}
          >
            <Text style={[styles.articleTitle, { color: theme.text }]}>Send feedback</Text>
            <Icon name="chevron-right" size={18} color={theme.muted} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.articleRow}
            activeOpacity={0.75}
            onPress={() => navigation.navigate('ReportProblem')}
          >
            <Text style={[styles.articleTitle, { color: theme.text }]}>Report a problem</Text>
            <Icon name="chevron-right" size={18} color={theme.muted} />
          </TouchableOpacity>
        </View>

        {/* Open Revy Support Row (No Card Box) */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => navigation.navigate('AskVehiCare')}
          style={styles.revSupportRow}
        >
          <View style={styles.revSupportLeft}>
            <RevMascot
              pose="clear"
              size={38}
            />
            <View>
              <Text style={[styles.revSupportTitle, { color: theme.text }]}>
                Still need a hand?
              </Text>
              <Text style={[styles.revSupportSub, { color: theme.textSecondary }]}>
                Chat directly with Revy
              </Text>
            </View>
          </View>
          <Icon name="call-made" size={18} color={BRAND} />
        </TouchableOpacity>
      </ScrollView>
      <CustomModal {...modalState} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 56,
  },
  askRevLink: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12.5,
  },
  searchPill: {
    height: 46,
    borderRadius: 999,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
    marginBottom: 20,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    paddingVertical: 0,
  },
  topicGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginBottom: 24,
  },
  topicTile: {
    width: '48.2%',
    borderRadius: 22,
    padding: 16,
  },
  topicIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  topicTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  topicDesc: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
    marginTop: 2,
  },
  sectionBlock: {
    marginBottom: 24,
  },
  sectionEyebrow: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
    marginBottom: 8,
  },
  hairlineList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  articleRow: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  articleTitle: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13.5,
    flex: 1,
  },
  faqRow: {
    paddingVertical: 14,
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  faqLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    flex: 1,
  },
  faqNum: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  faqQuestion: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13.5,
    lineHeight: 19,
    flex: 1,
  },
  faqPlus: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 18,
    lineHeight: 20,
  },
  faqAnswer: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    lineHeight: 19,
    paddingLeft: 26,
    paddingTop: 8,
  },
  emptyFaq: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 20,
  },
  revSupportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  revSupportLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  revSupportTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  revSupportSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 1,
  },
});

export default HelpSupportScreen;
