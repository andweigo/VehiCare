import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import RepairShopCard from '../components/RepairShopCard';
import RepairShopDetails from '../components/RepairShopDetails';
import RepairShopMap from '../components/RepairShopMap';
import RevMascot from '../components/RevMascot';
import SkeletonLoader, { useScreenSkeleton } from '../components/SkeletonLoader';
import SplitScreenHeader from '../components/SplitScreenHeader';
import { useSidebar } from '../context/SidebarContext';
import { useVehicle } from '../context/VehicleContext';
import useRepairShops, { LOCATION_PRESETS } from '../hooks/useRepairShops';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import LocationService from '../services/locationService';
import { showPermissionModal } from '../services/permissionService';
import {
  BRAND,
  STUDIO_CYAN,
  STUDIO_INK_DARK,
  STUDIO_LIME,
  STUDIO_PAPER,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'car', label: 'Car' },
  { id: 'motorcycle', label: 'Motorcycle' },
  { id: 'bicycle', label: 'Bicycle' },
];

const RepairShopsScreen = ({ navigation, route }) => {
  const { theme, themeName } = useTheme();
  const { openSidebar } = useSidebar();
  const isDark = themeName === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);

  const { activeVehicle } = useVehicle();
  const rawVehicleType =
    activeVehicle?.vehicle_type ??
    activeVehicle?.vehicleType ??
    activeVehicle?.type;
  const vehicleTypeString =
    typeof rawVehicleType === 'object' && rawVehicleType !== null
      ? rawVehicleType.name || rawVehicleType.type || 'car'
      : typeof rawVehicleType === 'string'
      ? rawVehicleType
      : 'car';

  const displayVehicleType = String(vehicleTypeString).toLowerCase();

  const {
    shops,
    loading,
    refreshing,
    acquiringLocation,
    permissionState,
    error,
    userLocation,
    deviceGpsLocation,
    acquireCurrentGpsLocation,
    selectedShopId,
    activeShopModal,
    setActiveShopModal,
    isMapExpanded,
    setIsMapExpanded,
    selectShop,
    setManualLocation,
    updateSelectedLocationName,
    searchRadiusKm,
    requestPermissionAndAcquire,
    acquireFreshLocation,
    categoryFilter,
    setCategoryFilter,
    reload,
  } = useRepairShops(displayVehicleType);

  const routeOption = route?.params?.initialOption || route?.params?.option;
  const [activeOption, setActiveOption] = useState(routeOption || 'find');
  const [locationModalVisible, setLocationModalVisible] = useState(false);
  const [isMapInteracting, setIsMapInteracting] = useState(false);
  const pinRequestSeqRef = useRef(0);

  useEffect(() => {
    if (routeOption && (routeOption === 'find' || routeOption === 'own')) {
      setActiveOption(routeOption);
    }
  }, [routeOption]);

  const handleSelectLocationPreset = (preset) => {
    pinRequestSeqRef.current += 1;
    setManualLocation(preset);
    setLocationModalVisible(false);
  };

  const handleSetLocationPin = async (coords) => {
    const latitude = Number(coords?.latitude);
    const longitude = Number(coords?.longitude);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return;
    }

    const requestId = ++pinRequestSeqRef.current;

    // Place the pin immediately without waiting for reverse geocoding
    setManualLocation({
      latitude,
      longitude,
      name: 'Selected Location',
    });

    const geocodedName = await LocationService.reverseGeocode(
      latitude,
      longitude,
    );

    // Ignore stale reverse-geocode responses if the user moved the pin or chose another city
    if (pinRequestSeqRef.current === requestId && geocodedName) {
      updateSelectedLocationName(latitude, longitude, geocodedName);
    }
  };

  const showSkeleton = useScreenSkeleton(loading && !refreshing, 'RepairShops');

  if (showSkeleton) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
        edges={['top']}
      >
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={theme.background}
        />
        <SkeletonLoader variant="repairShops" />
      </SafeAreaView>
    );
  }

  const needsLocationPermission =
    !deviceGpsLocation &&
    permissionState !== 'GRANTED_PRECISE' &&
    permissionState !== 'GRANTED_APPROXIMATE';

  const activePillBg = isDark ? STUDIO_PAPER : '#101014';
  const activePillText = isDark ? STUDIO_INK_DARK : '#FFFFFF';

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!isMapInteracting}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => reload(true)}
            tintColor={BRAND}
            colors={[BRAND]}
          />
        }
      >
        <SplitScreenHeader
          onBack={() => navigation?.goBack()}
          onMenu={openSidebar}
          topLabel="Nearby"
          bottomLabel="repair shops"
        />

        {/* Compact Segmented Pill Switch (Find Nearby / Own Shop) */}
        <View
          style={[styles.segmentTrack, { backgroundColor: theme.surface }]}
        >
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => setActiveOption('find')}
            style={[
              styles.segmentPill,
              activeOption === 'find' && { backgroundColor: activePillBg },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    activeOption === 'find'
                      ? activePillText
                      : theme.textSecondary,
                },
              ]}
            >
              Find nearby
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => setActiveOption('own')}
            style={[
              styles.segmentPill,
              activeOption === 'own' && { backgroundColor: activePillBg },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    activeOption === 'own'
                      ? activePillText
                      : theme.textSecondary,
                },
              ]}
            >
              Trusted shop
            </Text>
          </TouchableOpacity>
        </View>

        {activeOption === 'find' ? (
          <>
            {/* Open Hairline Location Row or Permission Prompt */}
            {needsLocationPermission ? (
              <View
                style={[
                  styles.permissionStrip,
                  { backgroundColor: theme.surface },
                ]}
              >
                <View style={styles.permissionHeader}>
                  <Icon name="my-location" size={19} color={BRAND} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.permTitle, { color: theme.text }]}>
                      Enable location
                    </Text>
                    <Text
                      style={[styles.permSub, { color: theme.textSecondary }]}
                    >
                      Find listed shops near you or pick a city manually.
                    </Text>
                  </View>
                </View>

                <View style={styles.permActions}>
                  <TouchableOpacity
                    style={[styles.permPrimaryBtn, { backgroundColor: BRAND }]}
                    activeOpacity={0.86}
                    onPress={() => requestPermissionAndAcquire()}
                  >
                    {acquiringLocation ? (
                      <ActivityIndicator size="small" color={STUDIO_INK_DARK} />
                    ) : (
                      <Text style={styles.permPrimaryText}>Allow GPS</Text>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.permSecondaryBtn,
                      { backgroundColor: theme.subtleFill },
                    ]}
                    activeOpacity={0.8}
                    onPress={() => setLocationModalVisible(true)}
                  >
                    <Text style={[styles.permSecondaryText, { color: theme.text }]}>
                      Choose city
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View
                style={[
                  styles.locationRow,
                  {
                    borderTopColor: theme.border,
                    borderBottomColor: theme.border,
                  },
                ]}
              >
                <TouchableOpacity
                  style={styles.locationLeft}
                  activeOpacity={0.78}
                  onPress={() => setLocationModalVisible(true)}
                >
                  <Icon
                    name="place"
                    size={18}
                    color={userLocation?.accuracyColor || BRAND}
                  />
                  <View style={styles.locationTextCol}>
                    <Text style={[styles.locationEyebrow, { color: theme.muted }]}>
                      {userLocation?.isManual ? 'SELECTED CITY' : 'CURRENT LOCATION'}
                      {Number.isFinite(Number(userLocation?.accuracy)) &&
                      Number(userLocation?.accuracy) > 0
                        ? ` · ${userLocation.accuracy}m`
                        : ''}
                    </Text>
                    <Text
                      style={[styles.locationValue, { color: theme.text }]}
                      numberOfLines={1}
                    >
                      {acquiringLocation
                        ? 'Updating GPS...'
                        : userLocation?.name || 'Detecting location...'}
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.locationRight}>
                  <TouchableOpacity
                    style={[styles.gpsBtn, { backgroundColor: theme.subtleFill }]}
                    activeOpacity={0.75}
                    onPress={() => acquireFreshLocation()}
                    disabled={acquiringLocation}
                    accessibilityLabel="Refine GPS Location"
                  >
                    {acquiringLocation ? (
                      <ActivityIndicator size="small" color={BRAND} />
                    ) : (
                      <Icon name="gps-fixed" size={16} color={theme.text} />
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => setLocationModalVisible(true)}
                  >
                    <Text style={[styles.changeLink, { color: BRAND }]}>
                      Change
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Default Fallback Area Notice when GPS is denied & no saved city */}
            {userLocation?.isFallback && !acquiringLocation && (
              <View
                style={[
                  styles.fallbackNoticeStrip,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                ]}
              >
                <Icon name="info-outline" size={16} color={BRAND} style={{ marginTop: 1 }} />
                <Text style={[styles.fallbackNoticeText, { color: theme.textSecondary }]}>
                  Showing default area ({userLocation.name}). Enable GPS or pick your city for closer shops.
                </Text>
                <TouchableOpacity
                  activeOpacity={0.75}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={() => setLocationModalVisible(true)}
                >
                  <Text style={[styles.changeLink, { color: BRAND }]}>Pick city</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Low GPS accuracy subtle inline note */}
            {userLocation &&
              Number.isFinite(Number(userLocation.accuracy)) &&
              Number(userLocation.accuracy) > 0 &&
              !userLocation.isGoodAccuracy &&
              !userLocation.isManual &&
              !acquiringLocation && (
                <Text style={styles.lowAccuracyNote}>
                  Low GPS accuracy ({userLocation.accuracy}m) — move outdoors or pick a city for closer results.
                </Text>
              )}

            {/* Map Area */}
            <View style={styles.mapWrap}>
              <RepairShopMap
                shops={shops}
                userLocation={userLocation}
                deviceGpsLocation={deviceGpsLocation}
                selectedShopId={selectedShopId}
                onSelectShop={selectShop}
                onSetLocationPin={handleSetLocationPin}
                onRecenterGps={requestPermissionAndAcquire}
                onMapGestureChange={setIsMapInteracting}
                onOpenLocationSearch={() => setLocationModalVisible(true)}
                isExpanded={isMapExpanded}
                onToggleExpand={() => setIsMapExpanded((prev) => !prev)}
              />
            </View>

            {/* Category Filter Pills (Paper active, subtle inactive) */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {CATEGORIES.map((cat) => {
                const isSelected = categoryFilter === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    activeOpacity={0.82}
                    onPress={() => setCategoryFilter(cat.id)}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: isSelected
                          ? activePillBg
                          : theme.surface,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        {
                          color: isSelected
                            ? activePillText
                            : theme.textSecondary,
                        },
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Section Header */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Directory results
              </Text>
              <Text style={[styles.sectionCount, { color: theme.muted }]}>
                {shops.length} {shops.length === 1 ? 'shop' : 'shops'}
              </Text>
            </View>

            {loading && !refreshing && (
              <SkeletonLoader variant="repairShopsList" />
            )}

            {error && !loading && (
              <View style={[styles.stateBlock, { backgroundColor: theme.surface }]}>
                <Text style={[styles.stateTitle, { color: '#EF4444' }]}>
                  Couldn't load shops
                </Text>
                <Text style={[styles.stateSub, { color: theme.textSecondary }]}>
                  {error}
                </Text>
                <TouchableOpacity
                  style={[styles.stateBtn, { backgroundColor: BRAND }]}
                  onPress={() => reload()}
                >
                  <Text style={styles.stateBtnText}>Try again</Text>
                </TouchableOpacity>
              </View>
            )}

            {!loading && !error && shops.length === 0 && (
              <View style={styles.emptyWrap}>
                <RevMascot pose="scan" size={64} animated={false} />
                <Text style={[styles.stateTitle, { color: theme.text, marginTop: 12 }]}>
                  No shops within {searchRadiusKm} km
                </Text>
                <Text style={[styles.stateSub, { color: theme.textSecondary }]}>
                  Try switching categories or selecting another city nearby.
                </Text>
                <TouchableOpacity
                  style={[styles.stateBtn, { backgroundColor: activePillBg }]}
                  onPress={() => setLocationModalVisible(true)}
                >
                  <Text style={[styles.stateBtnText, { color: activePillText }]}>
                    Change city
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {!loading &&
              !error &&
              shops.map((shop) => (
                <RepairShopCard
                  key={shop.id}
                  shop={shop}
                  isSelected={selectedShopId === shop.id}
                  onPressCard={selectShop}
                />
              ))}

            <Text style={[styles.footerNote, { color: theme.muted }]}>
              Listed shops are independent establishments managed in the VehiCare directory and are not affiliated or sponsored.
            </Text>
          </>
        ) : (
          /* Own Trusted Shop View — Minimalist Open Canvas */
          <View style={styles.ownShopWrap}>
            <RevMascot pose="wrench" size={76} />
            <Text style={[styles.ownShopTitle, { color: theme.text }]}>
              Visit your trusted mechanic
            </Text>
            <Text style={[styles.ownShopBody, { color: theme.textSecondary }]}>
              You're always free to go directly to a repair shop or technician you already know. Bring your Revy summary along to help speed up inspection.
            </Text>

            <View
              style={[
                styles.ownTipRow,
                {
                  borderTopColor: theme.border,
                  borderBottomColor: theme.border,
                },
              ]}
            >
              <Icon
                name="check-circle-outline"
                size={18}
                color={isDark ? STUDIO_LIME : '#16A34A'}
              />
              <Text style={[styles.ownTipText, { color: theme.textSecondary }]}>
                VehiCare directory listings are optional and purely informational.
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.permPrimaryBtn, { backgroundColor: BRAND, width: '100%' }]}
              activeOpacity={0.86}
              onPress={() => setActiveOption('find')}
            >
              <Text style={styles.permPrimaryText}>Explore nearby shops instead</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Location Selector Bottom Sheet */}
      <Modal
        visible={locationModalVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setLocationModalVisible(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setLocationModalVisible(false)}
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: isDark ? '#141419' : '#FFFFFF',
                borderTopColor: theme.border,
                paddingBottom: safeBottomPadding,
              },
            ]}
          >
            <View
              style={[
                styles.dragHandle,
                {
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.16)'
                    : 'rgba(16,16,20,0.14)',
                },
              ]}
            />
            <View style={styles.sheetHeader}>
              <View>
                <Text style={[styles.sheetEyebrow, { color: theme.muted }]}>
                  LOCATION
                </Text>
                <Text style={[styles.sheetTitle, { color: theme.text }]}>
                  Choose search area
                </Text>
              </View>
              <Pressable
                style={[styles.sheetCloseBtn, { backgroundColor: theme.subtleFill }]}
                onPress={() => setLocationModalVisible(false)}
              >
                <Icon name="close" size={18} color={theme.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetList}
            >
              <TouchableOpacity
                style={[styles.gpsPresetRow, { backgroundColor: theme.surface }]}
                activeOpacity={0.82}
                onPress={async () => {
                  setLocationModalVisible(false);
                  const fix = await acquireCurrentGpsLocation();
                  if (!fix) {
                    showPermissionModal({
                      badgeLabel: 'LOCATION ACCESS',
                      icon: 'location-on',
                      title: 'GPS Location Access',
                      message:
                        'VehiCare needs device location to discover repair shops near you. Enable location in App Settings.',
                      primaryLabel: 'Open Settings',
                      secondaryLabel: 'Cancel',
                      onConfirm: () => LocationService.openSettings(),
                    });
                  }
                }}
              >
                <Icon
                  name="my-location"
                  size={19}
                  color={isDark ? STUDIO_CYAN : '#0284C7'}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.presetTitle, { color: theme.text }]}>
                    Use current GPS location
                  </Text>
                  <Text style={[styles.presetSub, { color: theme.textSecondary }]}>
                    Discover shops closest to your position
                  </Text>
                </View>
                <Icon name="chevron-right" size={18} color={theme.muted} />
              </TouchableOpacity>

              <Text style={[styles.sheetSectionLabel, { color: theme.muted }]}>
                CITIES
              </Text>

              {LOCATION_PRESETS.map((preset) => {
                const isSelected = userLocation?.name === preset.name;
                return (
                  <TouchableOpacity
                    key={preset.id}
                    style={[
                      styles.cityRow,
                      { borderBottomColor: theme.border },
                    ]}
                    activeOpacity={0.76}
                    onPress={() => handleSelectLocationPreset(preset)}
                  >
                    <Text
                      style={[
                        styles.cityName,
                        { color: isSelected ? BRAND : theme.text },
                      ]}
                    >
                      {preset.name}
                    </Text>
                    {isSelected && (
                      <Icon name="check" size={18} color={BRAND} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <RepairShopDetails
        visible={Boolean(activeShopModal)}
        shop={activeShopModal}
        onClose={() => setActiveShopModal(null)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 112,
  },
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    marginBottom: 18,
  },
  segmentPill: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  permissionStrip: {
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    gap: 14,
  },
  permissionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  permTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
    marginBottom: 2,
  },
  permSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    lineHeight: 18,
  },
  permActions: {
    flexDirection: 'row',
    gap: 10,
  },
  permPrimaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  permPrimaryText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13.5,
    color: STUDIO_INK_DARK,
  },
  permSecondaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  permSecondaryText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 16,
    gap: 10,
  },
  locationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  locationTextCol: {
    flex: 1,
    minWidth: 0,
  },
  locationEyebrow: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 10,
    letterSpacing: 1,
  },
  locationValue: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14.5,
    marginTop: 2,
  },
  locationRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  gpsBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeLink: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  fallbackNoticeStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 14,
  },
  fallbackNoticeText: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    lineHeight: 17,
  },
  lowAccuracyNote: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    color: '#F5B942',
    marginTop: -8,
    marginBottom: 14,
    lineHeight: 17,
  },
  mapWrap: {
    marginBottom: 16,
    borderRadius: 20,
    overflow: 'hidden',
  },
  filterRow: {
    gap: 8,
    paddingBottom: 18,
  },
  filterPill: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sectionTitle: {
    fontFamily: 'Inter_24pt-SemiBold',
    fontSize: 18,
    letterSpacing: -0.35,
  },
  sectionCount: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12.5,
  },
  stateBlock: {
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    marginVertical: 12,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 16,
  },
  stateTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 16,
    marginBottom: 6,
    textAlign: 'center',
  },
  stateSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 16,
  },
  stateBtn: {
    height: 42,
    paddingHorizontal: 22,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13.5,
    color: STUDIO_INK_DARK,
  },
  footerNote: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
    lineHeight: 17,
    marginTop: 22,
  },
  ownShopWrap: {
    alignItems: 'center',
    paddingTop: 24,
    paddingHorizontal: 8,
  },
  ownShopTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 22,
    letterSpacing: -0.5,
    marginTop: 14,
    marginBottom: 8,
    textAlign: 'center',
  },
  ownShopBody: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 22,
  },
  ownTipRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 24,
  },
  ownTipText: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    lineHeight: 18,
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    maxHeight: '78%',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  sheetEyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  sheetTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 21,
    letterSpacing: -0.4,
  },
  sheetCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetList: {
    paddingBottom: 12,
  },
  gpsPresetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 18,
    marginBottom: 18,
  },
  presetTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14.5,
  },
  presetSub: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  sheetSectionLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cityName: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 15,
  },
});

export default RepairShopsScreen;
