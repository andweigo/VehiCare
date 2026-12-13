import { useEffect, useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { getLegalConsentStatus } from '../api/legalApi';
import { useAuth } from '../context/AuthContext';
import { useVehicle } from '../context/VehicleContext';
import { LEGAL_VERSIONS } from '../data/legalDocuments';

import AboutScreen from '../screens/AboutScreen';
import ActivityScreen from '../screens/ActivityScreen';
import AskVehiCareScreen from '../screens/AskVehiCareScreen';
import AuthLoadingScreen from '../screens/AuthLoadingScreen';
import DashboardScreen from '../screens/DashboardScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import HelpArticleScreen from '../screens/HelpArticleScreen';
import HelpSupportScreen from '../screens/HelpSupportScreen';
import HistoryScreen from '../screens/HistoryScreen';
import LegalConsentUpdateScreen from '../screens/LegalConsentUpdateScreen';
import LoginScreen from '../screens/LoginScreen';
import MaintenanceCategoryScreen from '../screens/MaintenanceCategoryScreen';
import MaintenanceGuideScreen from '../screens/MaintenanceGuideScreen';
import MaintenanceScreen from '../screens/MaintenanceScreen';
import ManagePlanScreen from '../screens/ManagePlanScreen';
import MyVehiclesScreen from '../screens/MyVehiclesScreen';
import NotificationPreferencesScreen from '../screens/NotificationPreferencesScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import OtpVerificationScreen from '../screens/OtpVerificationScreen';
import PersonalInformationScreen from '../screens/PersonalInformationScreen';
import PrivacyScreen from '../screens/PrivacyScreen';
import ProfileScreen from '../screens/ProfileScreen';
import RegisterScreen from '../screens/RegisterScreen';
import RepairShopsScreen from '../screens/RepairShopsScreen';
import ReportProblemScreen from '../screens/ReportProblemScreen';
import ResetPasswordScreen from '../screens/ResetPasswordScreen';
import SendFeedbackScreen from '../screens/SendFeedbackScreen';
import SettingsScreen from '../screens/SettingsScreen';
import SmartRecommendationsScreen from '../screens/SmartRecommendationsScreen';
import TermsScreen from '../screens/TermsScreen';
import VehicleCorrectionRequestScreen from '../screens/VehicleCorrectionRequestScreen';
import VehicleDetailsScreen from '../screens/VehicleDetailsScreen';
import VehicleHealthScreen from '../screens/VehicleHealthScreen';
import VehicleLoadingScreen from '../screens/VehicleLoadingScreen';
import WelcomeScreen from '../screens/WelcomeScreen';

const Stack = createNativeStackNavigator();

// Screens that need an account. Guests may use Revy (within their free tries), Repair Shops,
// Activity, My Garage, Settings and Help; everything here sends them to sign in instead.
export const GUEST_LOCKED_SCREENS = {
  Maintenance: 'Keep It Maintained',
  MaintenanceCategory: 'Keep It Maintained',
  MaintenanceGuide: 'Maintenance Guide',
  MaintenanceHistory: 'History',
  History: 'History',
  VehicleHealth: 'Vehicle Health',
  SmartRecommendations: 'Smart Recommendations',
  Notifications: 'Alerts',
  NotificationPreferences: 'Notification settings',
  MaintenanceReminders: 'Notification settings',
  PersonalInformation: 'Personal information',
};

// Guarding the route itself covers every entry point: tab bar, sidebar, Revy results, notifications.
export const GuestLockedScreen = ({ navigation, route }) => {
  useEffect(() => {
    const params = {
      authPrompt: {
        feature: GUEST_LOCKED_SCREENS[route.name],
        route: { name: route.name, params: route.params ?? null },
      },
    };
    const dashboardInStack = navigation.getState?.()?.routes?.some(r => r.name === 'Dashboard');
    if (dashboardInStack) {
      navigation.navigate('Dashboard', params); // pops back to it, removing this placeholder
    } else {
      navigation.replace('Dashboard', params);
    }
  }, [navigation, route]);
  return null;
};

const forGuest = (isGuest, name, Component) =>
  isGuest && GUEST_LOCKED_SCREENS[name] ? GuestLockedScreen : Component;

/**
 * Shared application routes. Guests get placeholders for account-only screens.
 */
const renderAppScreens = (isGuest = false) => (
  <>
    {/* =========================
        VEHICLE MANAGEMENT
    ========================= */}
    <Stack.Screen
      name="VehicleCorrectionRequest"
      component={VehicleCorrectionRequestScreen}
    />
    <Stack.Screen
      name="Vehicles"
      component={MyVehiclesScreen}
    />
    <Stack.Screen
      name="MyVehicles"
      component={MyVehiclesScreen}
    />

    {/* =========================
        ASK VEHICARE / DIAGNOSTICS
    ========================= */}
    <Stack.Screen
      name="AskVehiCare"
      component={AskVehiCareScreen}
    />

    {/* =========================
        NOTIFICATIONS & PREFERENCES
    ========================= */}
    <Stack.Screen
      name="Notifications"
      component={forGuest(isGuest, 'Notifications', NotificationsScreen)}
    />
    <Stack.Screen
      name="NotificationPreferences"
      component={forGuest(isGuest, 'NotificationPreferences', NotificationPreferencesScreen)}
    />
    <Stack.Screen
      name="MaintenanceReminders"
      component={forGuest(isGuest, 'MaintenanceReminders', NotificationPreferencesScreen)}
    />

    {/* =========================
        MAINTENANCE & HISTORY
    ========================= */}
    <Stack.Screen
      name="Maintenance"
      component={forGuest(isGuest, 'Maintenance', MaintenanceScreen)}
    />
    <Stack.Screen
      name="MaintenanceCategory"
      component={forGuest(isGuest, 'MaintenanceCategory', MaintenanceCategoryScreen)}
    />
    <Stack.Screen
      name="MaintenanceGuide"
      component={forGuest(isGuest, 'MaintenanceGuide', MaintenanceGuideScreen)}
    />
    <Stack.Screen
      name="MaintenanceHistory"
      component={forGuest(isGuest, 'MaintenanceHistory', HistoryScreen)}
    />
    <Stack.Screen
      name="History"
      component={forGuest(isGuest, 'History', HistoryScreen)}
    />
    <Stack.Screen
      name="Activity"
      component={ActivityScreen}
    />

    {/* =========================
        HEALTH & SHOPS
    ========================= */}
    <Stack.Screen
      name="VehicleHealth"
      component={forGuest(isGuest, 'VehicleHealth', VehicleHealthScreen)}
    />
    <Stack.Screen
      name="SmartRecommendations"
      component={forGuest(isGuest, 'SmartRecommendations', SmartRecommendationsScreen)}
    />
    <Stack.Screen
      name="RepairShops"
      component={RepairShopsScreen}
    />

    {/* =========================
        ACCOUNT & PROFILE
    ========================= */}
    <Stack.Screen
      name="Profile"
      component={ProfileScreen}
    />
    <Stack.Screen
      name="PersonalInformation"
      component={forGuest(isGuest, 'PersonalInformation', PersonalInformationScreen)}
    />
    <Stack.Screen
      name="ManagePlan"
      component={ManagePlanScreen}
    />
    <Stack.Screen
      name="Premium"
      component={ManagePlanScreen}
    />
    <Stack.Screen
      name="Subscription"
      component={ManagePlanScreen}
    />
    <Stack.Screen
      name="Settings"
      component={SettingsScreen}
    />
    <Stack.Screen
      name="HelpSupport"
      component={HelpSupportScreen}
    />
    <Stack.Screen
      name="HelpArticle"
      component={HelpArticleScreen}
    />
    <Stack.Screen
      name="About"
      component={AboutScreen}
    />
    <Stack.Screen
      name="Terms"
      component={TermsScreen}
    />
    <Stack.Screen
      name="Privacy"
      component={PrivacyScreen}
    />
    <Stack.Screen
      name="SendFeedback"
      component={SendFeedbackScreen}
    />
    <Stack.Screen
      name="ReportProblem"
      component={ReportProblemScreen}
    />

    {/* =========================
        VERIFICATION (IF REQUIRED)
    ========================= */}
    <Stack.Screen
      name="OtpVerification"
      component={OtpVerificationScreen}
    />
  </>
);

const AppNavigator = () => {
  const {
    user,
    isAuthenticated,
    loading: authLoading,
    isGuest,
    isNewRegistration,
    logout,
    pendingAuthRedirect,
    consumePendingAuthRedirect,
  } = useAuth();
  const { activeVehicle, vehicles, loading: vehicleLoading, pendingVehicle } = useVehicle();

  const [legalConsentState, setLegalConsentState] = useState({
    required: false,
    currentVersions: null,
    versionMismatch: false,
    statusError: false,
  });

  const checkLegalConsent = async () => {
    if (!isAuthenticated || !user || user.role === 'admin' || typeof getLegalConsentStatus !== 'function') {
      setLegalConsentState({
        required: false,
        currentVersions: null,
        versionMismatch: false,
        statusError: false,
      });
      return;
    }

    try {
      const status = await getLegalConsentStatus();
      const resolvedCurrentVersions =
        status?.current_versions ||
        (status?.terms_version || status?.privacy_version
          ? {
              terms_version: status.terms_version,
              privacy_version: status.privacy_version,
              effective_date: status.effective_date,
            }
          : null);
      if (status && status.accepted_current_versions === false) {
        const currentVersions = resolvedCurrentVersions;
        const versionMismatch = Boolean(
          currentVersions &&
            ((currentVersions.terms_version &&
              currentVersions.terms_version !== LEGAL_VERSIONS.terms) ||
              (currentVersions.privacy_version &&
                currentVersions.privacy_version !== LEGAL_VERSIONS.privacy)),
        );
        setLegalConsentState({
          required: true,
          currentVersions,
          versionMismatch,
          statusError: false,
        });
      } else {
        setLegalConsentState({
          required: false,
          currentVersions: resolvedCurrentVersions,
          versionMismatch: false,
          statusError: false,
        });
      }
    } catch (_) {
      // Never lock users out on offline/transient network check errors
    }
  };

  useEffect(() => {
    checkLegalConsent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    if (isAuthenticated && !isNewRegistration && !legalConsentState.required && pendingAuthRedirect?.name) {
      const timer = setTimeout(() => {
        consumePendingAuthRedirect?.();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isAuthenticated, isNewRegistration, legalConsentState.required, pendingAuthRedirect, consumePendingAuthRedirect]);

  const [initialBootstrapDone, setInitialBootstrapDone] = useState(false);
  useEffect(() => {
    if (!authLoading && (!isAuthenticated || !vehicleLoading)) {
      setInitialBootstrapDone(true);
    }
  }, [authLoading, isAuthenticated, vehicleLoading]);

  // Show clean branded splash screen strictly during initial launch session bootstrap
  const isInitialLoading = !initialBootstrapDone && (
    authLoading ||
    (isAuthenticated && vehicleLoading)
  );

  if (isInitialLoading) {
    return (
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'fade',
        }}
      >
        <Stack.Screen
          name="AuthLoading"
          component={AuthLoadingScreen}
        />
      </Stack.Navigator>
    );
  }

  // Determine whether an authenticated user already has vehicle(s)
  const hasAccountVehicles = Boolean(
    activeVehicle || (Array.isArray(vehicles) && vehicles.length > 0),
  );

  // Determine whether a guest already has a configured vehicle
  const hasGuestVehicle = Boolean(
    (pendingVehicle && Object.keys(pendingVehicle).length > 0) ||
      (!isAuthenticated && activeVehicle && Object.keys(activeVehicle).length > 0),
  );

  // Key the navigator by top-level auth flow so switching from authenticated
  // to signed-out atomically replaces the native stack instead of popping
  // Profile/Settings and flashing Dashboard underneath.
  const authFlowKey = isAuthenticated
    ? legalConsentState.required
      ? 'auth-legal'
      : isNewRegistration
      ? 'auth-onboarding'
      : 'auth'
    : isGuest
    ? 'guest'
    : 'signed-out';

  const ALLOWED_REDIRECT_ROUTES = new Set([
    'Dashboard',
    'AskVehiCare',
    'Vehicles',
    'MyVehicles',
    'ManagePlan',
    'Premium',
    'Subscription',
    'Maintenance',
    'SmartRecommendations',
    'VehicleHealth',
    'History',
    'Notifications',
    'Profile',
    'Settings',
    'RepairShops',
  ]);

  const resolvedAuthInitialRoute =
    isAuthenticated &&
    !legalConsentState.required &&
    !isNewRegistration &&
    pendingAuthRedirect?.name &&
    ALLOWED_REDIRECT_ROUTES.has(pendingAuthRedirect.name)
      ? pendingAuthRedirect.name
      : undefined;

  return (
    <Stack.Navigator
      key={authFlowKey}
      initialRouteName={resolvedAuthInitialRoute}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        animationDuration: 150,
        freezeOnBlur: true,
      }}
    >
      {isAuthenticated ? (
        legalConsentState.required ? (
          <>
            <Stack.Screen name="LegalConsentUpdate">
              {props => (
                <LegalConsentUpdateScreen
                  {...props}
                  currentVersions={legalConsentState.currentVersions}
                  versionMismatch={legalConsentState.versionMismatch}
                  statusError={legalConsentState.statusError}
                  onAccepted={() =>
                    setLegalConsentState(prev => ({ ...prev, required: false }))
                  }
                  onRetry={checkLegalConsent}
                  onLogout={logout}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="Terms" component={TermsScreen} />
            <Stack.Screen name="Privacy" component={PrivacyScreen} />
          </>
        ) :
        /* ==========================================================
           AUTHENTICATED FLOW
           Guarantees Login, Register, and Welcome are NOT in history.
           Hardware Back on Dashboard exits/backgrounds app.
        ========================================================== */
        isNewRegistration ? (
          hasAccountVehicles ? (
            <>
              <Stack.Screen
                name="VehicleLoading"
                component={VehicleLoadingScreen}
              />
              <Stack.Screen
                name="Dashboard"
                component={DashboardScreen}
              />
              <Stack.Screen
                name="VehicleDetails"
                component={VehicleDetailsScreen}
              />
              {renderAppScreens()}
            </>
          ) : (
            <>
              <Stack.Screen
                name="VehicleDetails"
                component={VehicleDetailsScreen}
              />
              <Stack.Screen
                name="VehicleLoading"
                component={VehicleLoadingScreen}
              />
              <Stack.Screen
                name="Dashboard"
                component={DashboardScreen}
              />
              {renderAppScreens()}
            </>
          )
        ) : (
          <>
            <Stack.Screen
              name="Dashboard"
              component={DashboardScreen}
            />
            <Stack.Screen
              name="VehicleLoading"
              component={VehicleLoadingScreen}
            />
            <Stack.Screen
              name="VehicleDetails"
              component={VehicleDetailsScreen}
            />
            {renderAppScreens()}
          </>
        )
      ) : isGuest ? (
        /* ==========================================================
           GUEST FLOW
           Allows guest vehicle onboarding, dashboard, diagnostics,
           profile, plus upgrade entry points to Login and Register.
        ========================================================== */
        hasGuestVehicle ? (
          <>
            <Stack.Screen
              name="Dashboard"
              component={DashboardScreen}
            />
            <Stack.Screen
              name="VehicleLoading"
              component={VehicleLoadingScreen}
            />
            <Stack.Screen
              name="VehicleDetails"
              component={VehicleDetailsScreen}
            />
            {renderAppScreens(true)}
            {/* Guest account upgrade entry points */}
            <Stack.Screen
              name="Login"
              component={LoginScreen}
            />
            <Stack.Screen
              name="Register"
              component={RegisterScreen}
            />
            <Stack.Screen
              name="ForgotPassword"
              component={ForgotPasswordScreen}
            />
            <Stack.Screen
              name="ResetPassword"
              component={ResetPasswordScreen}
            />
          </>
        ) : (
          <>
            <Stack.Screen
              name="VehicleDetails"
              component={VehicleDetailsScreen}
            />
            <Stack.Screen
              name="VehicleLoading"
              component={VehicleLoadingScreen}
            />
            <Stack.Screen
              name="Dashboard"
              component={DashboardScreen}
            />
            {renderAppScreens(true)}
            {/* Guest account upgrade entry points */}
            <Stack.Screen
              name="Login"
              component={LoginScreen}
            />
            <Stack.Screen
              name="Register"
              component={RegisterScreen}
            />
            <Stack.Screen
              name="ForgotPassword"
              component={ForgotPasswordScreen}
            />
            <Stack.Screen
              name="ResetPassword"
              component={ResetPasswordScreen}
            />
          </>
        )
      ) : (
        /* ==========================================================
           SIGNED-OUT FLOW
           Default entry point for unauthenticated users.
           Contains ONLY signed-out auth screens so logging out
           immediately returns to Welcome.
        ========================================================== */
        <>
          <Stack.Screen
            name="Welcome"
            component={WelcomeScreen}
          />
          <Stack.Screen
            name="Login"
            component={LoginScreen}
          />
          <Stack.Screen
            name="Register"
            component={RegisterScreen}
          />
          <Stack.Screen
            name="OtpVerification"
            component={OtpVerificationScreen}
          />
          <Stack.Screen
            name="ForgotPassword"
            component={ForgotPasswordScreen}
          />
          <Stack.Screen
            name="ResetPassword"
            component={ResetPasswordScreen}
          />
          <Stack.Screen
            name="Terms"
            component={TermsScreen}
          />
          <Stack.Screen
            name="Privacy"
            component={PrivacyScreen}
          />
        </>
      )}
    </Stack.Navigator>
  );
};

export default AppNavigator;
