import { ActivityIndicator, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import RevMascot from '../components/RevMascot';
import { BRAND } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const AuthLoadingScreen = () => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme?.background || '#0D0D10' }]}
      edges={['top', 'bottom']}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme?.background || '#0D0D10'}
      />
      <View style={styles.content}>
        <View style={styles.mascotWrap}>
          <RevMascot
            pose="wave"
            size={96}
          />
        </View>
        <Text style={[styles.title, { color: theme?.text || '#F5F5F7' }]}>
          VehiCare
        </Text>
        <Text style={[styles.subtitle, { color: theme?.textSecondary || '#8E8E98' }]}>
          {'Smart Multi-Vehicle Diagnostics\n& Maintenance Companion'}
        </Text>
        <ActivityIndicator
          size="small"
          color={theme?.accent || BRAND}
          style={styles.spinner}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  mascotWrap: {
    marginBottom: 18,
  },
  title: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 30,
    letterSpacing: -0.9,
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 270,
  },
  spinner: {
    marginTop: 28,
  },
});

export default AuthLoadingScreen;
