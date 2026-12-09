import React from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BRAND, STUDIO_INK_DARK, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const RepairShopDetails = ({
  visible = false,
  shop = null,
  onClose = () => {},
}) => {
  const { theme, themeName } = useTheme();
  const isDark = themeName === 'dark';
  const insets = useSafeAreaInsets();

  if (!shop) return null;

  const distanceText =
    shop.distance_formatted ||
    (shop.distance_km !== undefined && shop.distance_km !== null
      ? `${shop.distance_km} km`
      : 'Nearby');

  const rawCategory = shop.vehicle_category;
  const categoryString =
    typeof rawCategory === 'object' && rawCategory !== null
      ? rawCategory.name || rawCategory.type || 'Vehicle repair'
      : rawCategory
      ? String(rawCategory)
      : 'Vehicle repair';

  const handleOpenDirections = () => {
    const lat = Number(shop.latitude);
    const lng = Number(shop.longitude);
    const label = encodeURIComponent(shop.name || 'Repair Shop');
    if (
      shop.latitude === null ||
      shop.latitude === undefined ||
      shop.longitude === null ||
      shop.longitude === undefined ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
      return;
    }

    const latLng = `${lat},${lng}`;
    const url = Platform.select({
      ios: `maps:0,0?q=${label}@${latLng}`,
      android: `geo:0,0?q=${latLng}(${label})`,
    });

    Linking.openURL(url).catch(() => {
      Linking.openURL(
        `https://www.google.com/maps/search/?api=1&query=${latLng}`,
      );
    });
  };

  const handleCallShop = () => {
    if (shop.phone) {
      Linking.openURL(`tel:${shop.phone}`).catch((err) =>
        console.warn('Cannot open dialer:', err),
      );
    }
  };

  const handleOpenWebsite = () => {
    if (shop.website) {
      const url = shop.website.startsWith('http')
        ? shop.website
        : `https://${shop.website}`;
      Linking.openURL(url).catch((err) =>
        console.warn('Cannot open website:', err),
      );
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: isDark ? '#141419' : '#FFFFFF',
              borderTopColor: theme.border,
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

          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={styles.titleWrap}>
              <Text style={[styles.eyebrow, { color: theme.muted }]}>
                {categoryString.toUpperCase()} · {distanceText.toUpperCase()} AWAY
              </Text>
              <View style={styles.nameRow}>
                <Text
                  style={[styles.shopName, { color: theme.text }]}
                  numberOfLines={2}
                >
                  {shop.name}
                </Text>
                {shop.verified && (
                  <Icon
                    name="verified"
                    size={17}
                    color={isDark ? STUDIO_LIME : '#16A34A'}
                  />
                )}
              </View>
            </View>

            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: theme.subtleFill }]}
              onPress={onClose}
            >
              <Icon name="close" size={18} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={[
              styles.bodyContent,
              { paddingBottom: Math.max(insets.bottom, 20) + 22 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <View
              style={[styles.detailRow, { borderBottomColor: theme.border }]}
            >
              <Icon name="place" size={18} color={BRAND} style={styles.rowIcon} />
              <View style={styles.rowTextCol}>
                <Text style={[styles.rowLabel, { color: theme.muted }]}>
                  ADDRESS
                </Text>
                <Text style={[styles.rowValue, { color: theme.text }]}>
                  {shop.address || 'Near listed coordinates'}
                </Text>
              </View>
            </View>

            <View
              style={[styles.detailRow, { borderBottomColor: theme.border }]}
            >
              <Icon
                name="schedule"
                size={18}
                color={theme.textSecondary}
                style={styles.rowIcon}
              />
              <View style={styles.rowTextCol}>
                <Text style={[styles.rowLabel, { color: theme.muted }]}>
                  HOURS
                </Text>
                <Text style={[styles.rowValue, { color: theme.text }]}>
                  {shop.opening_hours || 'Hours not listed'}
                </Text>
              </View>
            </View>

            {shop.phone ? (
              <TouchableOpacity
                style={[styles.detailRow, { borderBottomColor: theme.border }]}
                activeOpacity={0.76}
                onPress={handleCallShop}
              >
                <Icon
                  name="phone"
                  size={18}
                  color={BRAND}
                  style={styles.rowIcon}
                />
                <View style={styles.rowTextCol}>
                  <Text style={[styles.rowLabel, { color: theme.muted }]}>
                    PHONE
                  </Text>
                  <Text style={[styles.rowValue, { color: BRAND }]}>
                    {shop.phone}
                  </Text>
                </View>
                <Icon name="call-made" size={16} color={theme.muted} />
              </TouchableOpacity>
            ) : null}

            {shop.website ? (
              <TouchableOpacity
                style={[styles.detailRow, { borderBottomColor: theme.border }]}
                activeOpacity={0.76}
                onPress={handleOpenWebsite}
              >
                <Icon
                  name="language"
                  size={18}
                  color={BRAND}
                  style={styles.rowIcon}
                />
                <View style={styles.rowTextCol}>
                  <Text style={[styles.rowLabel, { color: theme.muted }]}>
                    WEBSITE
                  </Text>
                  <Text
                    style={[styles.rowValue, { color: BRAND }]}
                    numberOfLines={1}
                  >
                    {shop.website}
                  </Text>
                </View>
                <Icon name="call-made" size={16} color={theme.muted} />
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={[styles.directionsBtn, { backgroundColor: BRAND }]}
              activeOpacity={0.86}
              onPress={handleOpenDirections}
            >
              <Icon name="directions" size={18} color={STUDIO_INK_DARK} />
              <Text style={styles.directionsBtnText}>Open in Maps</Text>
            </TouchableOpacity>

            <Text style={[styles.disclaimerText, { color: theme.muted }]}>
              Listed in the VehiCare directory ({Number(shop.latitude).toFixed(4)},{' '}
              {Number(shop.longitude).toFixed(4)}). Independent third-party shop.
            </Text>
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
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    maxHeight: '82%',
    paddingTop: 12,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 4,
    paddingBottom: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleWrap: {
    flex: 1,
    marginRight: 14,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10.5,
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shopName: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: -0.4,
    flexShrink: 1,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyContent: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 38,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowIcon: {
    marginTop: 3,
  },
  rowTextCol: {
    flex: 1,
  },
  rowLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10.5,
    letterSpacing: 0.9,
    marginBottom: 5,
  },
  rowValue: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 14.5,
    lineHeight: 21,
  },
  directionsBtn: {
    height: 54,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 26,
    marginBottom: 16,
  },
  directionsBtnText: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 15,
    color: STUDIO_INK_DARK,
  },
  disclaimerText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
});

export default RepairShopDetails;
