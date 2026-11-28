import React, { useMemo, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import {
  CHARACTER_AVATARS,
  isCharacterAvatarUri,
} from '../utils/profilePhoto';

const CATEGORIES = ['All', 'Male', 'Female', 'All Genders', 'Mascot'];

const CharacterAvatarPicker = ({
  selectedUri = '',
  onSelect,
  onPickGallery,
  compact = false,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const [activeCategory, setActiveCategory] = useState('All');

  const filteredAvatars = useMemo(() => {
    if (activeCategory === 'All') {
      return CHARACTER_AVATARS;
    }
    return CHARACTER_AVATARS.filter(a => a.category === activeCategory);
  }, [activeCategory]);

  const chipBg = isDark ? '#1E1E26' : '#F3F4F6';
  const cardBg = isDark ? '#1B1B22' : '#F4F5F7';
  const hasCustomPhoto = Boolean(selectedUri) && !isCharacterAvatarUri(selectedUri);

  return (
    <View style={styles.container}>
      {/* Category Filter Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {CATEGORIES.map(cat => {
          const active = activeCategory === cat;
          return (
            <TouchableOpacity
              key={cat}
              activeOpacity={0.8}
              onPress={() => setActiveCategory(cat)}
              style={[
                styles.filterChip,
                { backgroundColor: active ? BRAND : chipBg },
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  { color: active ? STUDIO_INK_DARK : theme.textSecondary },
                ]}
              >
                {cat}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Character Grid */}
      <View style={styles.grid}>
        {filteredAvatars.map(avatar => {
          const isSelected = selectedUri === avatar.id;
          return (
            <TouchableOpacity
              key={avatar.id}
              activeOpacity={0.82}
              onPress={() => onSelect?.(avatar.id)}
              style={[
                styles.avatarCell,
                compact && styles.avatarCellCompact,
                {
                  backgroundColor: isSelected
                    ? 'rgba(255, 93, 46, 0.14)'
                    : cardBg,
                  borderColor: isSelected ? BRAND : 'transparent',
                },
              ]}
            >
              <View style={styles.avatarRingWrap}>
                <Image
                  source={avatar.source}
                  style={styles.avatarImage}
                  resizeMode="cover"
                />
                {isSelected ? (
                  <View style={styles.checkBadge}>
                    <Icon name="check" size={11} color={STUDIO_INK_DARK} />
                  </View>
                ) : null}
              </View>
              <Text
                style={[styles.avatarName, { color: theme.text }]}
                numberOfLines={1}
              >
                {avatar.name}
              </Text>
              <Text
                style={[styles.avatarRole, { color: theme.textSecondary }]}
                numberOfLines={1}
              >
                {avatar.role}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Optional Gallery Upload Row */}
      {typeof onPickGallery === 'function' ? (
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={onPickGallery}
          style={[
            styles.galleryBtn,
            {
              backgroundColor: hasCustomPhoto
                ? 'rgba(255, 93, 46, 0.12)'
                : cardBg,
            },
          ]}
        >
          <Icon
            name="photo-library"
            size={17}
            color={hasCustomPhoto ? BRAND : theme.textSecondary}
          />
          <Text
            style={[
              styles.galleryBtnText,
              { color: hasCustomPhoto ? BRAND : theme.text },
            ]}
          >
            {hasCustomPhoto ? 'Using custom gallery photo · Change' : 'Or upload from gallery'}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 6,
    paddingBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  filterText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 11.5,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  avatarCell: {
    width: '23%',
    minWidth: 72,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  avatarCellCompact: {
    paddingVertical: 8,
  },
  avatarRingWrap: {
    position: 'relative',
    width: 48,
    height: 48,
    marginBottom: 6,
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  checkBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: BRAND,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 11.5,
    textAlign: 'center',
  },
  avatarRole: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 9.5,
    textAlign: 'center',
    marginTop: 1,
  },
  galleryBtn: {
    marginTop: 12,
    height: 42,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  galleryBtnText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
});

export default React.memo(CharacterAvatarPicker);
