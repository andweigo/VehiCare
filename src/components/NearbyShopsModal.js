import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  PermissionsAndroid,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { vehicleApi } from '../api/vehicleApi';
import useCustomModal from '../hooks/useCustomModal';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import { BRAND, STUDIO_INK_DARK, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import CustomModal from './CustomModal';

import LocationService from '../services/locationService';
import { getErrorMessage } from '../utils/networkError';

const NearbyShopsModal = ({
  visible,
  onClose,
  diagnosticId,
  vehicleTypeInput,
  vehicleType: vehicleTypeProp,
  onReferralSuccess,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);
  const { modalState, showModal } = useCustomModal();
  const [loading, setLoading] = useState(false);
  const [shops, setShops] = useState([]);
  const [selectedShopId, setSelectedShopId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const rawVehicleType = vehicleTypeInput ?? vehicleTypeProp ?? 'car';
  const vehicleType =
    typeof rawVehicleType === 'object' && rawVehicleType !== null
      ? rawVehicleType.name || rawVehicleType.type || 'car'
      : String(rawVehicleType || 'car');

  useEffect(() => {
    if (visible) {
      fetchNearbyShops();
    }
  }, [visible, vehicleType]);

  const requestLocationPermission = async () => {
    if (Platform.OS !== 'android') return true;
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Location Permission',
          message:
            'VehiCare needs access to your location to find nearby repair shops.',
          buttonPositive: 'Allow',
          buttonNegative: 'Deny',
        },
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch (err) {
      console.warn('Location permission error:', err);
      return false;
    }
  };

  const fetchNearbyShops = async () => {
    setLoading(true);
    const hasPermission = await requestLocationPermission();

    let latitude = 14.5995;
    let longitude = 120.9842;
    if (hasPermission && typeof LocationService?.getFreshHighAccuracyLocation === 'function') {
      try {
        const coords = await LocationService.getFreshHighAccuracyLocation({
          acquisitionTimeoutMs: 6000,
        });
        if (coords && Number.isFinite(coords.latitude) && Number.isFinite(coords.longitude)) {
          latitude = coords.latitude;
          longitude = coords.longitude;
        }
      } catch (_) {}
    }

    try {
      const results = await vehicleApi.getNearbyShops({
        vehicle_type: vehicleType,
        latitude,
        longitude,
      });
      setShops(Array.isArray(results) ? results : []);
    } catch (error) {
      console.warn('Failed to fetch nearby shops:', error?.message);
      showModal({
        title: 'Unable to load shops',
        message: 'Unable to fetch nearby repair shops. Please try again.',
        type: 'error',
        primaryLabel: 'OK',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSelectShop = async (shop) => {
    setSelectedShopId(shop.id);
    setSubmitting(true);

    try {
      await vehicleApi.createServiceReferral({
        diagnostic_id: diagnosticId || null,
        repair_shop_id: shop.id,
        shop_name: shop.name,
        shop_address: shop.address,
        shop_phone: shop.phone ?? shop.phone_number ?? null,
        is_custom_shop: false,
        notes: `Selected from Revy diagnostic recommendation for ${vehicleType}`,
      });

      showModal({
        title: 'Referral Sent',
        message: `Your repair request has been shared with ${shop.name}.`,
        type: 'success',
        primaryLabel: 'OK',
        onConfirm: () => {
          onClose();
          if (onReferralSuccess) onReferralSuccess(shop);
        },
      });
    } catch (error) {
      console.error('Service referral creation error:', error);
      showModal({
        title: 'Referral Failed',
        message:
          getErrorMessage(error, 'Failed to create service referral.'),
        type: 'error',
        primaryLabel: 'OK',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderShopItem = ({ item }) => {
    const isSelected = selectedShopId === item.id;
    const rawCategory = item.vehicle_category;
    const categoryString =
      typeof rawCategory === 'object' && rawCategory !== null
        ? rawCategory.name || rawCategory.type || 'Vehicle'
        : rawCategory
        ? String(rawCategory)
        : 'Vehicle';

    return (
      <View style={[styles.shopRow, { borderBottomColor: theme.border }]}>
        <View style={styles.shopTop}>
          <View style={styles.titleWrap}>
            <View style={styles.nameRow}>
              <Text
                style={[styles.shopName, { color: theme.text }]}
                numberOfLines={1}
              >
                {item.name}
              </Text>
              {(item.verified ?? item.is_certified) && (
                <Icon
                  name="verified"
                  size={15}
                  color={isDark ? STUDIO_LIME : '#16A34A'}
                />
              )}
            </View>
            <Text
              style={[styles.metaLine, { color: theme.textSecondary }]}
              numberOfLines={1}
            >
              {categoryString} ·{' '}
              {item.distance_formatted ||
                (item.distance_km !== undefined && item.distance_km !== null
                  ? `${item.distance_km} km`
                  : 'Nearby')}
              {typeof item.rating === 'number' ? ` · ★ ${item.rating.toFixed(1)}` : ''}
            </Text>
          </View>
        </View>

        {item.address ? (
          <Text
            style={[styles.addressText, { color: theme.muted }]}
            numberOfLines={1}
          >
            {item.address}
          </Text>
        ) : null}

        <TouchableOpacity
          style={[styles.selectBtn, { backgroundColor: BRAND }]}
          onPress={() => handleSelectShop(item)}
          disabled={submitting}
          activeOpacity={0.86}
        >
          {submitting && isSelected ? (
            <ActivityIndicator size="small" color={STUDIO_INK_DARK} />
          ) : (
            <Text style={styles.selectBtnText}>Send referral</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="overFullScreen"
        statusBarTranslucent
        transparent
        onRequestClose={onClose}
      >
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

          <SafeAreaView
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

          <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
            <View>
              <Text style={[styles.eyebrow, { color: theme.muted }]}>
                SERVICE REFERRAL
              </Text>
              <Text style={[styles.headerTitle, { color: theme.text }]}>
                Nearby shops
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: theme.subtleFill }]}
              onPress={onClose}
            >
              <Icon name="close" size={18} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={BRAND} />
              <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
                Finding nearby repair shops...
              </Text>
            </View>
          ) : (
            <FlatList
              data={shops}
              keyExtractor={(item) => String(item.id)}
              renderItem={renderShopItem}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyWrap}>
                  <Icon name="storefront" size={34} color={theme.muted} />
                  <Text style={[styles.emptyTitle, { color: theme.text }]}>
                    No repair shops found
                  </Text>
                  <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                    No directory shops match your current criteria right now.
                  </Text>
                </View>
              }
            />
          )}
          </SafeAreaView>
        </View>
      </Modal>
      <CustomModal {...modalState} />
    </>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '85%',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  headerTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 21,
    letterSpacing: -0.4,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingWrap: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    marginTop: 12,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  shopRow: {
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  shopTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleWrap: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shopName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15.5,
  },
  metaLine: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    marginTop: 3,
  },
  addressText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 4,
  },
  selectBtn: {
    height: 42,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  selectBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13.5,
    color: STUDIO_INK_DARK,
  },
  emptyWrap: {
    paddingVertical: 36,
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 16,
    marginTop: 12,
  },
  emptyText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
});

export default NearbyShopsModal;
