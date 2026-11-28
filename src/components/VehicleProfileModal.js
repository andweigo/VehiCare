import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import Icon from 'react-native-vector-icons/MaterialIcons';
import vehicleApi from '../api/vehicleApi';
import { useVehicle } from '../context/VehicleContext';
import { saveGuestVehicle, saveVehiclePhoto } from '../services/storageService';
import {
  BRAND,
  STUDIO_INK_DARK,
  STUDIO_LIME,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { toPersistablePhoto } from '../utils/profilePhoto';
import {
  getDisplayValue,
  getVehicleDisplayName,
  normalizeVehicleProfile,
} from '../utils/vehicleDisplay';

const getVehicleIconName = (vehicleTypeValue, vehicleObj = null) => {
  let typeValue = vehicleTypeValue;

  if (typeValue && typeof typeValue === 'object') {
    const objectCandidates = [
      typeValue.name,
      typeValue.type,
      typeValue.label,
      typeValue.title,
      typeValue.value,
      typeValue.code,
      typeValue.category,
      typeValue.id,
    ];

    typeValue = objectCandidates.find(
      candidate => candidate !== undefined && candidate !== null && candidate !== '',
    );
  }

  const text = `${typeValue || ''}`.toLowerCase().trim();

  if (!text || text === 'unknown' || text === 'other') {
    const v = vehicleObj || (typeof vehicleTypeValue === 'object' ? vehicleTypeValue : null);
    if (v) {
      const brand = `${v.custom_brand || v.vehicle_brand || v.vehicleBrand || v.brand || ''}`.toLowerCase();
      const model = `${v.custom_model || v.vehicle_model || v.vehicleModel || v.model || ''}`.toLowerCase();
      const name = `${v.name || ''}`.toLowerCase();
      const combined = `${brand} ${model} ${name}`.trim();

      if (
        combined.includes('moto') ||
        combined.includes('scooter') ||
        combined.includes('mio') ||
        combined.includes('aerox') ||
        combined.includes('nmax') ||
        combined.includes('click') ||
        combined.includes('beat') ||
        combined.includes('wave') ||
        combined.includes('raider') ||
        combined.includes('sniper') ||
        combined.includes('vespa') ||
        combined.includes('ducati') ||
        combined.includes('kawasaki') ||
        combined.includes('harley') ||
        combined.includes('ktm') ||
        combined.includes('ninja') ||
        combined.includes('cbr') ||
        combined.includes('r15') ||
        combined.includes('r3') ||
        combined.includes('pcx') ||
        combined.includes('adv') ||
        combined.includes('barako') ||
        combined.includes('smash') ||
        combined.includes('tmax')
      ) {
        return 'motorcycle';
      }

      if (
        combined.includes('bicycle') ||
        combined.includes('bike') ||
        combined.includes('cycle') ||
        combined.includes('bmx') ||
        combined.includes('shimano') ||
        combined.includes('trek') ||
        combined.includes('giant')
      ) {
        return 'directions-bike';
      }

      if (combined.includes('bus')) {
        return 'directions-bus';
      }

      if (
        combined.includes('truck') ||
        combined.includes('van') ||
        combined.includes('pickup') ||
        combined.includes('hilux') ||
        combined.includes('ranger') ||
        combined.includes('navara') ||
        combined.includes('d-max') ||
        combined.includes('strada') ||
        combined.includes('hiace') ||
        combined.includes('urvan') ||
        combined.includes('l300')
      ) {
        return 'local-shipping';
      }
    }
  }

  if (
    text.includes('moto') ||
    text.includes('motor') ||
    text.includes('scooter') ||
    text.includes('two-wheeler') ||
    text.includes('moped')
  ) {
    return 'motorcycle';
  }

  if (text.includes('bicycle') || text.includes('bike') || text.includes('cycle')) {
    return 'directions-bike';
  }

  if (text.includes('bus')) {
    return 'directions-bus';
  }

  if (text.includes('truck') || text.includes('van') || text.includes('pickup')) {
    return 'local-shipping';
  }

  return 'directions-car';
};

const resolveVehiclePhoto = vehicle => {
  if (!vehicle || typeof vehicle !== 'object') return null;
  const candidates = [
    vehicle.photo_url,
    vehicle.image_url,
    vehicle.photo,
    vehicle.image,
    vehicle.custom_photo,
    vehicle.avatar,
    vehicle.thumbnail,
  ];
  return candidates.find(c => typeof c === 'string' && c.trim().length > 0) || null;
};

const VehicleProfileModal = ({
  visible,
  onClose,
  vehicleProfile,
  isPremium,
  mode = 'manage',
  onManageVehicles,
  onCorrectVehicle,
  onArchiveVehicle,
  onSetActive,
  onRestoreVehicle,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';

  const sheetBg = isDark ? '#141419' : '#FFFFFF';
  const surfaceBg = isDark ? '#1C1C22' : '#F3F4F6';

  let vehicleContext = null;
  try {
    vehicleContext = useVehicle();
  } catch (_) {
    // Graceful fallback outside provider
  }

  const activeVehicle = vehicleContext?.activeVehicle;
  const setActiveVehicle = vehicleContext?.setActiveVehicle;
  const setVehicles = vehicleContext?.setVehicles;

  const [isUploading, setIsUploading] = useState(false);

  const normalized = normalizeVehicleProfile(vehicleProfile);
  const vehicleName = getVehicleDisplayName(normalized, 'Your Vehicle');
  const vehicleYear = getDisplayValue(
    normalized?.vehicle_year ?? normalized?.vehicleYear ?? normalized?.custom_year,
    '—',
  );
  const vehicleBrand = getDisplayValue(
    normalized?.custom_brand || normalized?.vehicle_brand || normalized?.vehicleBrand,
    '—',
  );
  const vehicleModel = getDisplayValue(
    normalized?.custom_model || normalized?.vehicle_model || normalized?.vehicleModel,
    '—',
  );

  const rawVehicleType =
    normalized?.vehicle_type ??
    normalized?.vehicleType ??
    normalized?.vehicle_type_name ??
    normalized?.type ??
    normalized?.category;

  const vehicleIcon = getVehicleIconName(rawVehicleType, normalized);
  const deducedType =
    vehicleIcon === 'motorcycle'
      ? 'Motorcycle'
      : vehicleIcon === 'directions-bike'
      ? 'Bicycle'
      : vehicleIcon === 'local-shipping'
      ? 'Truck / Van'
      : vehicleIcon === 'directions-bus'
      ? 'Bus'
      : 'Car';

  const vehicleTypeLabel = getDisplayValue(rawVehicleType, '') || deducedType;

  const isCurrentlyActive = Boolean(
    (activeVehicle?.id &&
      vehicleProfile?.id &&
      String(activeVehicle.id) === String(vehicleProfile.id)) ||
      vehicleProfile?.isActive ||
      vehicleProfile?.is_active,
  );

  const isArchived = Boolean(
    vehicleProfile?.isArchived || vehicleProfile?.status === 'archived',
  );
  const photoUri = resolveVehiclePhoto(vehicleProfile);

  const statusColor = isArchived
    ? theme.textSecondary
    : isCurrentlyActive
    ? STUDIO_LIME
    : theme.textSecondary;
  const statusLabel = isArchived ? 'ARCHIVED' : isCurrentlyActive ? 'ACTIVE' : 'SAVED';

  const handlePickVehiclePhoto = async () => {
    if (!vehicleProfile) return;

    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        quality: 0.7,
        maxWidth: 800,
        maxHeight: 600,
        selectionLimit: 1,
        includeBase64: true,
      });

      if (result.didCancel || !result.assets?.length) {
        return;
      }

      const asset = result.assets[0];
      const newPhotoUri = toPersistablePhoto(asset);
      if (!newPhotoUri) {
        Alert.alert(
          'Invalid Photo',
          'Unable to use that photo. Please choose a different image.',
        );
        return;
      }

      setIsUploading(true);

      const updatedVehicle = {
        ...vehicleProfile,
        photo_url: newPhotoUri,
        image_url: newPhotoUri,
        photo: newPhotoUri,
        image: newPhotoUri,
      };

      if (typeof setVehicles === 'function' && vehicleProfile.id) {
        setVehicles(currentList =>
          currentList.map(v =>
            String(v.id) === String(vehicleProfile.id)
              ? {
                  ...v,
                  photo_url: newPhotoUri,
                  image_url: newPhotoUri,
                  photo: newPhotoUri,
                  image: newPhotoUri,
                }
              : v,
          ),
        );
      }

      if (typeof setActiveVehicle === 'function') {
        setActiveVehicle(prev => {
          if (!vehicleProfile.id || String(prev?.id) === String(vehicleProfile.id)) {
            return {
              ...prev,
              photo_url: newPhotoUri,
              image_url: newPhotoUri,
              photo: newPhotoUri,
              image: newPhotoUri,
            };
          }
          return prev;
        });
      }

      try {
        await saveVehiclePhoto(vehicleProfile.id, newPhotoUri);

        const storedVehicles = await AsyncStorage.getItem('@vehicare_vehicles');
        if (storedVehicles && vehicleProfile.id) {
          const list = JSON.parse(storedVehicles);
          const updated = list.map(v =>
            String(v.id) === String(vehicleProfile.id)
              ? {
                  ...v,
                  photo_url: newPhotoUri,
                  image_url: newPhotoUri,
                  photo: newPhotoUri,
                  image: newPhotoUri,
                }
              : v,
          );
          await AsyncStorage.setItem('@vehicare_vehicles', JSON.stringify(updated));
        }

        if (typeof saveGuestVehicle === 'function' && !vehicleProfile.id) {
          await saveGuestVehicle(updatedVehicle);
        }
      } catch (storageErr) {
        console.warn('Vehicle photo local cache save note:', storageErr);
      }

      const isRealBackendId = Boolean(
        vehicleProfile.id && !isNaN(Number(vehicleProfile.id)),
      );

      if (isRealBackendId && typeof vehicleApi?.updateVehicle === 'function') {
        try {
          const cleanUpdatePayload = {
            vehicle_type_id:
              vehicleProfile.vehicle_type_id ||
              vehicleProfile.vehicle_type?.id ||
              null,
            vehicle_brand_id:
              vehicleProfile.vehicle_brand_id ||
              vehicleProfile.vehicle_brand?.id ||
              null,
            vehicle_model_id:
              vehicleProfile.vehicle_model_id ||
              vehicleProfile.vehicle_model?.id ||
              null,
            vehicle_year_id:
              vehicleProfile.vehicle_year_id ||
              vehicleProfile.vehicle_year?.id ||
              null,
            custom_brand: vehicleProfile.custom_brand || null,
            custom_model: vehicleProfile.custom_model || null,
            custom_year: vehicleProfile.custom_year || null,
            model_number: vehicleProfile.model_number || null,
            photo_url: newPhotoUri,
            image_url: newPhotoUri,
            photo: newPhotoUri,
            image: newPhotoUri,
          };

          await vehicleApi.updateVehicle(vehicleProfile.id, cleanUpdatePayload);
        } catch (apiErr) {
          console.warn(
            'Vehicle photo backend sync note (saved locally):',
            apiErr?.message || apiErr,
          );
        }
      }
    } catch (pickerErr) {
      console.error('Vehicle photo picker error:', pickerErr);
      Alert.alert(
        'Upload Error',
        'Unable to update vehicle photo right now. Please try again.',
      );
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
      testID="vehicle-profile-modal"
    >
      <View
        style={[
          styles.overlay,
          { backgroundColor: theme.modalOverlay || 'rgba(0, 0, 0, 0.72)' },
        ]}
      >
        <Pressable
          style={styles.backdropTouchable}
          onPress={onClose}
          testID="modal-backdrop-touchable"
        />

        <View
          style={[
            styles.sheetContainer,
            { backgroundColor: sheetBg, borderTopColor: theme.border },
          ]}
        >
          <View
            style={[
              styles.grabberPill,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.18)'
                  : 'rgba(16, 16, 20, 0.14)',
              },
            ]}
          />

          {/* Header */}
          <View style={styles.sheetHeader}>
            <View>
              <View style={styles.statusInlineRow}>
                <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                <Text style={[styles.eyebrow, { color: statusColor }]}>
                  {statusLabel} VEHICLE
                </Text>
              </View>
              <Text style={[styles.sheetTitle, { color: theme.text }]} numberOfLines={1}>
                {vehicleName}
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={[styles.closeBtn, { backgroundColor: surfaceBg }]}
              accessibilityLabel="Close sheet"
              testID="modal-close-button"
            >
              <Icon name="close" size={18} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollList}
          >
            {/* Photo or Vehicle Icon Fallback */}
            {photoUri ? (
              <View style={[styles.imageSurface, { backgroundColor: surfaceBg }]}>
                <Image
                  source={{ uri: photoUri }}
                  style={styles.imageOverviewPhoto}
                  resizeMode="cover"
                />
                <TouchableOpacity
                  style={styles.changePhotoPill}
                  activeOpacity={0.85}
                  onPress={handlePickVehiclePhoto}
                  disabled={isUploading}
                  accessibilityLabel="Change vehicle photo"
                >
                  {isUploading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Icon name="camera-alt" size={13} color="#FFFFFF" />
                      <Text style={styles.changePhotoPillText}>Change Photo</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.iconFallbackSurface, { backgroundColor: surfaceBg }]}
                activeOpacity={0.82}
                onPress={handlePickVehiclePhoto}
                disabled={isUploading}
              >
                {isUploading ? (
                  <View style={styles.uploadingBox}>
                    <ActivityIndicator size="small" color={BRAND} />
                    <Text style={[styles.uploadingText, { color: theme.textSecondary }]}>
                      Saving vehicle photo...
                    </Text>
                  </View>
                ) : (
                  <>
                    <Icon name={vehicleIcon} size={52} color={BRAND} />
                    <View style={styles.addPhotoPromptRow}>
                      <Icon name="add-a-photo" size={14} color={theme.textSecondary} />
                      <Text style={[styles.uploadSubtitle, { color: theme.textSecondary }]}>
                        Tap to add vehicle photo
                      </Text>
                    </View>
                  </>
                )}
              </TouchableOpacity>
            )}

            {/* Open 4-Column Hairline Spec Strip */}
            <View
              style={[
                styles.specStrip,
                { borderTopColor: theme.border, borderBottomColor: theme.border },
              ]}
            >
              <View style={styles.specColumn}>
                <Text style={[styles.specLabel, { color: theme.textSecondary }]}>TYPE</Text>
                <Text style={[styles.specValue, { color: theme.text }]} numberOfLines={1}>
                  {vehicleTypeLabel}
                </Text>
              </View>

              <View style={[styles.specDivider, { backgroundColor: theme.border }]} />

              <View style={styles.specColumn}>
                <Text style={[styles.specLabel, { color: theme.textSecondary }]}>YEAR</Text>
                <Text style={[styles.specValue, { color: theme.text }]} numberOfLines={1}>
                  {vehicleYear}
                </Text>
              </View>

              <View style={[styles.specDivider, { backgroundColor: theme.border }]} />

              <View style={styles.specColumn}>
                <Text style={[styles.specLabel, { color: theme.textSecondary }]}>BRAND</Text>
                <Text style={[styles.specValue, { color: theme.text }]} numberOfLines={1}>
                  {vehicleBrand}
                </Text>
              </View>

              <View style={[styles.specDivider, { backgroundColor: theme.border }]} />

              <View style={styles.specColumn}>
                <Text style={[styles.specLabel, { color: theme.textSecondary }]}>MODEL</Text>
                <Text style={[styles.specValue, { color: theme.text }]} numberOfLines={1}>
                  {vehicleModel}
                </Text>
              </View>
            </View>

            {/* Garage Actions */}
            <View style={styles.actionsContainer}>
              {mode === 'dashboard' ? (
                <TouchableOpacity
                  style={styles.primaryActionBtn}
                  activeOpacity={0.85}
                  onPress={() => {
                    onClose?.();
                    if (typeof onManageVehicles === 'function') {
                      onManageVehicles();
                    } else if (typeof onCorrectVehicle === 'function') {
                      onCorrectVehicle();
                    }
                  }}
                >
                  <Icon name={vehicleIcon} size={17} color={STUDIO_INK_DARK} />
                  <Text style={styles.primaryActionBtnText}>Manage My Vehicles</Text>
                </TouchableOpacity>
              ) : (
                <>
                  {!isArchived && !isCurrentlyActive ? (
                    <TouchableOpacity
                      style={styles.primaryActionBtn}
                      activeOpacity={0.85}
                      onPress={() => {
                        onClose?.();
                        onSetActive?.();
                      }}
                    >
                      <Icon name="check-circle" size={17} color={STUDIO_INK_DARK} />
                      <Text style={styles.primaryActionBtnText}>
                        Set as Active Vehicle
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  {!isArchived ? (
                    <View style={styles.multiActionRow}>
                      <TouchableOpacity
                        style={[styles.secondaryActionBtn, { backgroundColor: surfaceBg }]}
                        activeOpacity={0.8}
                        onPress={() => {
                          onClose?.();
                          onCorrectVehicle?.();
                        }}
                      >
                        <Icon name="edit" size={16} color={BRAND} />
                        <Text style={[styles.secondaryActionBtnText, { color: theme.text }]}>
                          Correct Info
                        </Text>
                      </TouchableOpacity>

                      {isPremium ? (
                        <TouchableOpacity
                          style={[styles.secondaryActionBtn, { backgroundColor: surfaceBg }]}
                          activeOpacity={0.8}
                          onPress={() => {
                            onClose?.();
                            onArchiveVehicle?.();
                          }}
                        >
                          <Icon name="archive" size={16} color={theme.textSecondary} />
                          <Text
                            style={[
                              styles.secondaryActionBtnText,
                              { color: theme.textSecondary },
                            ]}
                          >
                            Archive
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}

                  {isArchived ? (
                    <View style={styles.archivedBox}>
                      {typeof onRestoreVehicle === 'function' ? (
                        <TouchableOpacity
                          style={styles.primaryActionBtn}
                          activeOpacity={0.85}
                          onPress={() => {
                            onClose?.();
                            onRestoreVehicle();
                          }}
                        >
                          <Icon name="unarchive" size={17} color={STUDIO_INK_DARK} />
                          <Text style={styles.primaryActionBtnText}>
                            Restore Vehicle
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                      <Text
                        style={[styles.archivedActionText, { color: theme.textSecondary }]}
                      >
                        Restore this vehicle to request corrections or set it active.
                      </Text>
                    </View>
                  ) : null}
                </>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropTouchable: {
    ...StyleSheet.absoluteFillObject,
  },
  sheetContainer: {
    width: '100%',
    maxHeight: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 32 : 20,
  },
  grabberPill: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statusInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.5,
    fontFamily: 'Inter_18pt-Bold',
  },
  sheetTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 22,
    letterSpacing: -0.4,
    maxWidth: 260,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollList: {
    paddingBottom: 8,
  },
  imageSurface: {
    height: 184,
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 18,
  },
  imageOverviewPhoto: {
    width: '100%',
    height: '100%',
  },
  changePhotoPill: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(13, 13, 16, 0.84)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    gap: 6,
  },
  changePhotoPillText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
    color: '#FFFFFF',
  },
  iconFallbackSurface: {
    height: 156,
    width: '100%',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    gap: 10,
  },
  addPhotoPromptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  uploadSubtitle: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
  },
  uploadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  uploadingText: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13,
  },
  specStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 20,
  },
  specColumn: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  specDivider: {
    width: StyleSheet.hairlineWidth,
    height: 26,
  },
  specLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 9,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  specValue: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  actionsContainer: {
    gap: 10,
  },
  primaryActionBtn: {
    height: 52,
    borderRadius: 999,
    backgroundColor: BRAND,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryActionBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 15,
    color: STUDIO_INK_DARK,
  },
  multiActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryActionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryActionBtnText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  archivedBox: {
    gap: 10,
  },
  archivedActionText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
});

export default VehicleProfileModal;
