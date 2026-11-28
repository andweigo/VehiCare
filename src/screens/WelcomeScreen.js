import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';

import OnboardingPagination from '../components/OnboardingPagination';
import OnboardingSlide from '../components/OnboardingSlide';
import RevMascot from '../components/RevMascot';
import { useAuth } from '../context/AuthContext';
import { useVehicle } from '../context/VehicleContext';
import {
  getOnboardingCompleted,
  saveOnboardingCompleted,
} from '../services/storageService';
import { BRAND, STUDIO_INK_DARK, STUDIO_PAPER } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const slides = [
  {
    icon: 'medical-services',
    pose: 'scan',
    eyebrow: '01 · MULTIMODAL DIAGNOSTICS',
    titleTop: 'Diagnose',
    titleBottom: 'with Revy',
    title: 'Diagnose with Revy',
    description:
      'Share engine sounds, dashboard photos, short videos, or symptoms and get clear causes and safe next steps.',
  },
  {
    icon: 'build',
    pose: 'wrench',
    eyebrow: '02 · PROACTIVE UPKEEP',
    titleTop: 'Stay ahead of',
    titleBottom: 'maintenance',
    title: 'Stay ahead of maintenance',
    description:
      'Track your radial vehicle health score, step-by-step inspection guides, and realistic PHP repair estimates.',
  },
  {
    icon: 'directions-car',
    pose: 'clear',
    eyebrow: '03 · MULTI-VEHICLE GARAGE',
    titleTop: 'One garage,',
    titleBottom: 'every ride',
    title: 'One garage, every ride',
    description:
      'Manage cars, motorcycles, and bicycles with isolated health profiles and nearby repair shop discovery.',
  },
];

const INTRO_DURATION = 1600;

const WelcomeScreen = ({ navigation }) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const { width } = useWindowDimensions();
  const { continueAsGuest, logoutSignal } = useAuth();
  const { pendingVehicle } = useVehicle();

  const skipIntroImmediately = Boolean(logoutSignal > 0);
  const [introComplete, setIntroComplete] = useState(skipIntroImmediately);
  const [showAuthActions, setShowAuthActions] = useState(skipIntroImmediately);
  const [currentIndex, setCurrentIndex] = useState(0);

  const scrollViewRef = useRef(null);
  const logoScale = useRef(new Animated.Value(0.8)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const introTextOpacity = useRef(new Animated.Value(0)).current;
  const introTextTranslateY = useRef(new Animated.Value(12)).current;
  const onboardingOpacity = useRef(new Animated.Value(0)).current;
  const onboardingTranslateY = useRef(new Animated.Value(16)).current;
  const authOpacity = useRef(new Animated.Value(0)).current;
  const authTranslateY = useRef(new Animated.Value(20)).current;
  const scrollX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let isMounted = true;
    let timer = null;
    let introAnimation = null;

    const initOnboarding = async () => {
      const alreadyCompleted = await getOnboardingCompleted();
      if (!isMounted) return;

      if (alreadyCompleted) {
        setIntroComplete(true);
        setShowAuthActions(true);
        return;
      }

      introAnimation = Animated.sequence([
        Animated.parallel([
          Animated.spring(logoScale, {
            toValue: 1,
            friction: 7,
            tension: 65,
            useNativeDriver: true,
          }),
          Animated.timing(logoOpacity, {
            toValue: 1,
            duration: 450,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(introTextOpacity, {
            toValue: 1,
            duration: 420,
            useNativeDriver: true,
          }),
          Animated.timing(introTextTranslateY, {
            toValue: 0,
            duration: 420,
            useNativeDriver: true,
          }),
        ]),
      ]);

      introAnimation.start();

      timer = setTimeout(() => {
        if (!isMounted) return;
        Animated.parallel([
          Animated.timing(logoOpacity, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(introTextOpacity, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(introTextTranslateY, {
            toValue: -10,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start(() => {
          if (!isMounted) return;
          setIntroComplete(true);
          Animated.parallel([
            Animated.timing(onboardingOpacity, {
              toValue: 1,
              duration: 360,
              useNativeDriver: true,
            }),
            Animated.timing(onboardingTranslateY, {
              toValue: 0,
              duration: 360,
              useNativeDriver: true,
            }),
          ]).start();
        });
      }, INTRO_DURATION);
    };

    initOnboarding();

    return () => {
      isMounted = false;
      if (timer) clearTimeout(timer);
      if (introAnimation) introAnimation.stop();
    };
  }, [
    introTextOpacity,
    introTextTranslateY,
    logoOpacity,
    logoScale,
    onboardingOpacity,
    onboardingTranslateY,
  ]);

  useEffect(() => {
    if (!showAuthActions) return;

    authOpacity.setValue(0);
    authTranslateY.setValue(20);

    Animated.parallel([
      Animated.timing(authOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.spring(authTranslateY, {
        toValue: 0,
        friction: 8,
        tension: 60,
        useNativeDriver: true,
      }),
    ]).start();
  }, [showAuthActions, authOpacity, authTranslateY]);

  const handleContinueAsGuest = () => {
    saveOnboardingCompleted(true);
    if (typeof continueAsGuest === 'function') {
      continueAsGuest();
    }
  };

  const handleSignIn = () => {
    saveOnboardingCompleted(true);
    navigation.navigate('Login');
  };

  const handleCreateAccount = () => {
    saveOnboardingCompleted(true);
    navigation.navigate('Register', {
      ...(pendingVehicle
        ? {
            guestVehicleToClaim: pendingVehicle,
            redirectTo: { name: 'Dashboard' },
          }
        : {
            redirectTo: { name: 'VehicleDetails' },
          }),
    });
  };

  const scrollToIndex = (index) => {
    const node = scrollViewRef.current;
    if (!node) return;
    if (typeof node.scrollTo === 'function') {
      node.scrollTo({ x: index * width, animated: true });
      return;
    }
    if (typeof node.getNode === 'function') {
      node.getNode().scrollTo({ x: index * width, animated: true });
    }
  };

  const handleNext = () => {
    if (currentIndex < slides.length - 1) {
      const next = currentIndex + 1;
      setCurrentIndex(next);
      scrollToIndex(next);
      return;
    }
    handleOnboardingFinish();
  };

  const handleOnboardingFinish = () => {
    saveOnboardingCompleted(true);
    Animated.parallel([
      Animated.timing(onboardingOpacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(onboardingTranslateY, {
        toValue: -10,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setShowAuthActions(true);
    });
  };

  const handleMomentumScrollEnd = (event) => {
    const offset = event.nativeEvent.contentOffset.x;
    const nextIndex = Math.round(offset / width);
    if (nextIndex >= 0 && nextIndex < slides.length && nextIndex !== currentIndex) {
      setCurrentIndex(nextIndex);
    }
  };

  const renderIntro = () => (
    <Animated.View style={[styles.introContainer, { opacity: logoOpacity }]}>
      <Animated.View style={{ transform: [{ scale: logoScale }], marginBottom: 20 }}>
        <RevMascot pose="wave" size={116} />
      </Animated.View>
      <Animated.View
        style={[
          styles.introText,
          {
            opacity: introTextOpacity,
            transform: [{ translateY: introTextTranslateY }],
          },
        ]}
      >
        <Text style={[styles.introWordmark, { color: theme.text }]}>
          VehiCare
        </Text>
        <Text style={[styles.introSub, { color: theme.textSecondary }]}>
          Intelligent vehicle care, powered by Revy
        </Text>
      </Animated.View>
    </Animated.View>
  );

  const renderOnboarding = () => {
    const isLast = currentIndex === slides.length - 1;
    return (
      <Animated.View
        style={[
          styles.onboardingContainer,
          {
            opacity: onboardingOpacity,
            transform: [{ translateY: onboardingTranslateY }],
          },
        ]}
      >
        <View style={styles.topBar}>
          <Text style={[styles.stepTag, { color: theme.muted }]}>
            0{currentIndex + 1} / 0{slides.length}
          </Text>
          <TouchableOpacity
            onPress={handleOnboardingFinish}
            activeOpacity={0.72}
            hitSlop={{ top: 10, bottom: 10, left: 12, right: 12 }}
          >
            <Text style={[styles.skipText, { color: theme.textSecondary }]}>
              Skip
            </Text>
          </TouchableOpacity>
        </View>

        <Animated.ScrollView
          ref={scrollViewRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          bounces={false}
          scrollEventThrottle={16}
          decelerationRate="fast"
          onMomentumScrollEnd={handleMomentumScrollEnd}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { x: scrollX } } }],
            { useNativeDriver: true },
          )}
        >
          {slides.map((slide, index) => (
            <View key={`slide-${index}`} style={[styles.slidePage, { width }]}>
              <OnboardingSlide
                icon={slide.icon}
                pose={slide.pose}
                eyebrow={slide.eyebrow}
                titleTop={slide.titleTop}
                titleBottom={slide.titleBottom}
                title={slide.title}
                description={slide.description}
                isActive={currentIndex === index}
              />
            </View>
          ))}
        </Animated.ScrollView>

        <View style={styles.bottomBar}>
          <OnboardingPagination currentIndex={currentIndex} total={slides.length} />

          <TouchableOpacity
            style={[styles.nextPillBtn, { backgroundColor: BRAND }]}
            activeOpacity={0.86}
            onPress={handleNext}
          >
            <Text style={styles.nextPillText}>
              {isLast ? 'Get Started' : 'Continue'}
            </Text>
            <Icon name="arrow-forward" size={18} color={STUDIO_INK_DARK} />
          </TouchableOpacity>
        </View>
      </Animated.View>
    );
  };

  const renderAuthActions = () => (
    <Animated.View
      style={[
        styles.authContainer,
        {
          opacity: authOpacity,
          transform: [{ translateY: authTranslateY }],
        },
      ]}
    >
      <View style={styles.authHero}>
        <RevMascot pose="wave" size={114} style={styles.authMascot} />

        <Text style={[styles.authEyebrow, { color: BRAND }]}>VEHICARE · REVY</Text>
        <Text style={[styles.authTitleLight, { color: theme.textSecondary }]}>
          Smarter care for
        </Text>
        <Text style={[styles.authTitleBold, { color: theme.text }]}>
          every ride.
        </Text>
        <Text style={[styles.authSubtitle, { color: theme.textSecondary }]}>
          Diagnose symptoms, track vehicle health, and stay ahead of maintenance in one calm workspace.
        </Text>
      </View>

      <View style={styles.authButtons}>
        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: BRAND }]}
          onPress={handleSignIn}
          activeOpacity={0.86}
        >
          <Text style={styles.primaryButtonText}>Sign In</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.secondaryButton,
            { backgroundColor: isDark ? STUDIO_PAPER : '#101014' },
          ]}
          onPress={handleCreateAccount}
          activeOpacity={0.86}
        >
          <Text
            style={[
              styles.secondaryButtonText,
              { color: isDark ? STUDIO_INK_DARK : '#FFFFFF' },
            ]}
          >
            Create Account
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.guestButton, { backgroundColor: theme.surface }]}
          onPress={handleContinueAsGuest}
          activeOpacity={0.82}
        >
          <Text style={[styles.guestButtonText, { color: theme.text }]}>
            Continue as Guest
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={[styles.footer, { color: theme.muted }]}>
        Drive smarter · Diagnose faster · Maintain better
      </Text>
    </Animated.View>
  );

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={['top', 'bottom']}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />
      {!introComplete && renderIntro()}
      {introComplete && !showAuthActions && renderOnboarding()}
      {showAuthActions && renderAuthActions()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  introContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  introText: {
    alignItems: 'center',
  },
  introWordmark: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 32,
    letterSpacing: -0.9,
    marginBottom: 8,
  },
  introSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14.5,
    textAlign: 'center',
  },
  onboardingContainer: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingTop: 14,
    paddingBottom: 6,
  },
  stepTag: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
    letterSpacing: 1,
  },
  skipText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 14,
  },
  slidePage: {
    flex: 1,
  },
  bottomBar: {
    paddingHorizontal: 28,
    paddingBottom: 24,
    paddingTop: 12,
    gap: 20,
  },
  nextPillBtn: {
    height: 54,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  nextPillText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 15,
    color: STUDIO_INK_DARK,
  },
  authContainer: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 22,
    justifyContent: 'space-between',
  },
  authHero: {
    flex: 1,
    justifyContent: 'center',
  },
  authMascot: {
    marginBottom: 26,
  },
  authEyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 11,
    letterSpacing: 1.4,
    marginBottom: 10,
  },
  authTitleLight: {
    fontFamily: 'Inter_24pt-Light',
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -1.1,
  },
  authTitleBold: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -1.2,
    marginBottom: 14,
  },
  authSubtitle: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14.5,
    lineHeight: 22,
    maxWidth: 330,
  },
  authButtons: {
    gap: 11,
    marginBottom: 16,
  },
  primaryButton: {
    height: 54,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 15,
    color: STUDIO_INK_DARK,
  },
  secondaryButton: {
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
  },
  guestButton: {
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestButtonText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
  footer: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    textAlign: 'center',
  },
});

export default WelcomeScreen;
