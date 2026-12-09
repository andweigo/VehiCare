import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { BRAND, STUDIO_LIME } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const RepairShopCard = React.memo(({
  shop,
  isSelected = false,
  onPressCard = () => {},
}) => {
  const { theme, themeName } = useTheme();
  const isDark = themeName === 'dark';

  if (!shop) return null;

  const distanceText =
    shop.distance_formatted ||
    (shop.distance_km !== undefined && shop.distance_km !== null
      ? `${shop.distance_km} km`
      : shop.distance !== undefined && shop.distance !== null
      ? `${shop.distance} km`
      : 'Nearby');

  const rawCategory = shop.vehicle_category;
  const categoryString =
    typeof rawCategory === 'object' && rawCategory !== null
      ? rawCategory.name || rawCategory.type || 'All vehicles'
      : rawCategory
      ? String(rawCategory)
      : 'All vehicles';

  const catLower = categoryString.toLowerCase();
  const iconName = catLower.includes('motor')
    ? 'motorcycle'
    : catLower.includes('bike') || catLower.includes('bicycle')
    ? 'directions-bike'
    : 'build';

  return (
    <TouchableOpacity
      activeOpacity={0.76}
      style={[
        styles.row,
        {
          borderBottomColor: theme.border,
          backgroundColor: isSelected ? theme.surface : 'transparent',
          paddingHorizontal: isSelected ? 12 : 0,
          borderRadius: isSelected ? 16 : 0,
        },
      ]}
      onPress={() => onPressCard(shop)}
    >
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: isSelected
              ? 'rgba(255, 93, 46, 0.16)'
              : theme.surface,
          },
        ]}
      >
        <Icon
          name={iconName}
          size={19}
          color={isSelected ? BRAND : theme.textSecondary}
        />
      </View>

      <View style={styles.textCol}>
        <View style={styles.titleRow}>
          <Text
            style={[styles.shopName, { color: theme.text }]}
            numberOfLines={1}
          >
            {shop.name}
          </Text>
          {shop.verified && (
            <Icon
              name="verified"
              size={14}
              color={isDark ? STUDIO_LIME : '#16A34A'}
            />
          )}
        </View>

        <Text
          style={[styles.metaLine, { color: theme.textSecondary }]}
          numberOfLines={1}
        >
          {shop.address || 'Nearby'}
        </Text>
      </View>

      <View style={styles.rightCol}>
        <Text style={[styles.distanceText, { color: BRAND }]}>
          {distanceText}
        </Text>
        <Icon name="chevron-right" size={18} color={theme.muted} />
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 13,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  shopName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 15,
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  metaLine: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    marginTop: 2,
  },
  rightCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  distanceText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12.5,
  },
});

export default RepairShopCard;
