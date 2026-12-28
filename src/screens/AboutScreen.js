import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import RevMascot from '../components/RevMascot';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { BRAND } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { version as appVersion } from '../../package.json';

const FEATURES = [
  {
    icon: 'directions-car',
    title: 'Multi-Vehicle Garage',
    desc: 'Seamless support for cars, motorcycles, and bicycles with individualized profiles.',
  },
  {
    icon: 'psychology',
    title: 'Multimodal Revy Diagnostics',
    desc: 'Analyze symptoms through natural text descriptions, photos, audio clips, and video.',
  },
  {
    icon: 'build',
    title: 'Smart Maintenance Schedules',
    desc: 'Preventive service checklists, timely reminders, and step-by-step DIY guides.',
  },
  {
    icon: 'history',
    title: 'Service & Diagnostic History',
    desc: 'Digital logbook tracking vehicle health records and past Revy consultations.',
  },
  {
    icon: 'storefront',
    title: 'Nearby Repair Shop Locator',
    desc: 'Discover trusted local mechanics, auto shops, and bicycle service centers.',
  },
  {
    icon: 'sync-alt',
    title: 'Guest & Cloud Sync',
    desc: 'Try instantly as a guest, then carry your garage seamlessly when you register.',
  },
];

const VEHICLE_TYPES = [
  {
    name: 'Cars & Light Trucks',
    icon: 'directions-car',
    details: 'Sedans, SUVs, pickups, vans, hatchbacks',
  },
  {
    name: 'Motorcycles & Scooters',
    icon: 'motorcycle',
    details: 'Underbones, automatic scooters, big bikes',
  },
  {
    name: 'Bicycles',
    icon: 'directions-bike',
    details: 'Mountain, road, commuter, and city bikes',
  },
];

const AboutScreen = ({ navigation }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <SplitScreenHeader
          onBack={() => navigation.goBack()}
          topLabel="About"
          bottomLabel="VehiCare"
        />

        {/* OPEN BRAND HERO — Transparent Mascot directly on canvas */}
        <View style={[styles.heroBlock, { borderBottomColor: theme.border }]}>
          <RevMascot pose="wave" size={96} />

          <Text style={[styles.appName, { color: theme.text }]}>VehiCare</Text>
          <Text style={[styles.tagline, { color: BRAND }]}>
            Intelligent Multi-Vehicle Diagnostics & Care
          </Text>
          <Text style={[styles.versionText, { color: theme.textSecondary }]}>
            Version {appVersion}
          </Text>

          <Text style={[styles.purposeText, { color: theme.textSecondary }]}>
            VehiCare is a capstone-engineered mobile diagnostic companion designed to
            empower drivers and riders with clear, practical maintenance intelligence.
            Powered by Revy, it pairs multimodal symptom checks with actionable repair
            guidance to help prevent breakdowns.
          </Text>
        </View>

        {/* CORE FEATURES */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: BRAND }]}>CAPABILITIES</Text>
          <Text style={[styles.sectionHeading, { color: theme.text }]}>
            Built for everyday vehicle care
          </Text>

          <View style={[styles.listWrap, { borderTopColor: theme.border }]}>
            {FEATURES.map((feat, idx) => (
              <View
                key={idx}
                style={[styles.featureRow, { borderBottomColor: theme.border }]}
              >
                <Icon
                  name={feat.icon}
                  size={20}
                  color={BRAND}
                  style={styles.rowIcon}
                />
                <View style={styles.rowContent}>
                  <Text style={[styles.rowTitle, { color: theme.text }]}>
                    {feat.title}
                  </Text>
                  <Text style={[styles.rowDesc, { color: theme.textSecondary }]}>
                    {feat.desc}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* SUPPORTED VEHICLES */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: BRAND }]}>GARAGE COVERAGE</Text>
          <Text style={[styles.sectionHeading, { color: theme.text }]}>
            Supported vehicle categories
          </Text>

          <View style={[styles.listWrap, { borderTopColor: theme.border }]}>
            {VEHICLE_TYPES.map((v, idx) => (
              <View
                key={idx}
                style={[styles.vehicleRow, { borderBottomColor: theme.border }]}
              >
                <Icon
                  name={v.icon}
                  size={22}
                  color={theme.text}
                  style={styles.vehicleIcon}
                />
                <View style={styles.rowContent}>
                  <Text style={[styles.rowTitle, { color: theme.text }]}>
                    {v.name}
                  </Text>
                  <Text style={[styles.rowDesc, { color: theme.textSecondary }]}>
                    {v.details}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* CREDITS */}
        <View style={[styles.creditsBlock, { borderTopColor: theme.border }]}>
          <Text style={[styles.sectionEyebrow, { color: theme.textSecondary }]}>
            ENGINEERING
          </Text>
          <Text style={[styles.creditsTitle, { color: theme.text }]}>
            VehiCare Capstone Engineering Team
          </Text>
          <Text style={[styles.creditsText, { color: theme.textSecondary }]}>
            Built with React Native, Laravel 12 Sanctum, Google Gemini AI, and Firebase
            Authentication.
          </Text>
        </View>

        {/* ADVISORY DISCLAIMER — Open Hairline Footer Block (No Left-Stripe Callout Card) */}
        <View style={[styles.disclaimerStrip, { borderTopColor: theme.border }]}>
          <Text style={[styles.disclaimerTitle, { color: theme.text }]}>
            Revy Advisory Notice
          </Text>
          <Text style={[styles.disclaimerText, { color: theme.textSecondary }]}>
            Revy's diagnostics, probable causes, and cost estimates are for informational
            guidance only and do not replace a certified technician. Always consult a
            qualified mechanic for safety-critical repairs.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 44,
  },
  heroBlock: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 28,
    marginBottom: 28,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  appName: {
    fontSize: 28,
    fontFamily: 'Inter_24pt-Bold',
    letterSpacing: -0.6,
    marginTop: 12,
  },
  tagline: {
    fontSize: 13,
    fontFamily: 'Inter_18pt-SemiBold',
    textAlign: 'center',
    marginTop: 4,
  },
  versionText: {
    fontSize: 12,
    fontFamily: 'Inter_18pt-Regular',
    marginTop: 6,
    marginBottom: 16,
  },
  purposeText: {
    fontSize: 14,
    lineHeight: 22,
    fontFamily: 'Inter_18pt-Regular',
    textAlign: 'center',
  },
  sectionBlock: {
    marginBottom: 30,
  },
  sectionEyebrow: {
    fontSize: 10,
    letterSpacing: 1.5,
    fontFamily: 'Inter_18pt-Bold',
    marginBottom: 4,
  },
  sectionHeading: {
    fontSize: 19,
    fontFamily: 'Inter_24pt-SemiBold',
    letterSpacing: -0.3,
    marginBottom: 14,
  },
  listWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowIcon: {
    marginRight: 14,
    marginTop: 2,
  },
  vehicleIcon: {
    marginRight: 14,
  },
  rowContent: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontFamily: 'Inter_18pt-SemiBold',
    marginBottom: 3,
  },
  rowDesc: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Inter_18pt-Regular',
  },
  creditsBlock: {
    paddingTop: 20,
    marginBottom: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  creditsTitle: {
    fontSize: 15,
    fontFamily: 'Inter_18pt-SemiBold',
    marginBottom: 6,
  },
  creditsText: {
    fontSize: 13,
    lineHeight: 20,
    fontFamily: 'Inter_18pt-Regular',
  },
  disclaimerStrip: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 18,
  },
  disclaimerTitle: {
    fontSize: 13.5,
    fontFamily: 'Inter_18pt-SemiBold',
    marginBottom: 6,
  },
  disclaimerText: {
    fontSize: 12.5,
    lineHeight: 19,
    fontFamily: 'Inter_18pt-Regular',
  },
});

export default AboutScreen;
