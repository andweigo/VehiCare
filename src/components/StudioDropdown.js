import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BRAND } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

/**
 * StudioDropdown — clean modal dropdown picker matching VehiCare Studio light/dark theme.
 */
const StudioDropdown = ({
  label = 'Select an option',
  placeholder = 'Choose category',
  options = [],
  value = '',
  onChange,
  disabled = false,
  testID,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  const selectedOption = options.find(opt => opt.id === value) || null;
  const triggerBg = isDark ? '#18181F' : '#F4F4F7';
  const sheetBg = isDark ? '#14141A' : '#FFFFFF';

  return (
    <>
      <TouchableOpacity
        testID={testID}
        activeOpacity={0.82}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          styles.trigger,
          {
            backgroundColor: triggerBg,
            borderColor: open ? BRAND : theme.border,
            opacity: disabled ? 0.55 : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <View style={styles.triggerLeft}>
          {selectedOption?.icon ? (
            <View
              style={[
                styles.triggerIconWrap,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 93, 46, 0.14)'
                    : 'rgba(255, 93, 46, 0.10)',
                },
              ]}
            >
              <Icon name={selectedOption.icon} size={17} color={BRAND} />
            </View>
          ) : null}
          <Text
            style={[
              styles.triggerText,
              {
                color: selectedOption ? theme.text : theme.textSecondary,
              },
            ]}
            numberOfLines={1}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </Text>
        </View>

        <Icon
          name={open ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
          size={21}
          color={theme.textSecondary}
        />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(false)}
          />

          <View
            style={[
              styles.sheet,
              {
                backgroundColor: sheetBg,
                borderTopColor: theme.border,
                paddingBottom: Math.max(insets.bottom, 16) + 8,
              },
            ]}
          >
            <View
              style={[
                styles.handle,
                {
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.18)'
                    : 'rgba(16,16,20,0.14)',
                },
              ]}
            />

            <View
              style={[styles.sheetHeader, { borderBottomColor: theme.border }]}
            >
              <Text style={[styles.sheetTitle, { color: theme.text }]}>
                {label}
              </Text>
              <TouchableOpacity
                onPress={() => setOpen(false)}
                style={[styles.closeBtn, { backgroundColor: triggerBg }]}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Icon name="close" size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.optionsList}
            >
              {options.map((opt, idx) => {
                const isSelected = opt.id === value;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    activeOpacity={0.78}
                    onPress={() => {
                      onChange?.(opt.id);
                      setOpen(false);
                    }}
                    style={[
                      styles.optionRow,
                      idx < options.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.border,
                      },
                      isSelected && {
                        backgroundColor: isDark
                          ? 'rgba(255, 93, 46, 0.10)'
                          : 'rgba(255, 93, 46, 0.06)',
                      },
                    ]}
                  >
                    <View style={styles.optionLeft}>
                      {opt.icon ? (
                        <View
                          style={[
                            styles.optionIconWrap,
                            {
                              backgroundColor: isSelected
                                ? 'rgba(255, 93, 46, 0.16)'
                                : triggerBg,
                            },
                          ]}
                        >
                          <Icon
                            name={opt.icon}
                            size={18}
                            color={isSelected ? BRAND : theme.textSecondary}
                          />
                        </View>
                      ) : null}
                      <View style={styles.optionTextCol}>
                        <Text
                          style={[
                            styles.optionLabel,
                            {
                              color: isSelected ? BRAND : theme.text,
                              fontFamily: isSelected
                                ? 'Inter_18pt-Bold'
                                : 'Inter_18pt-Medium',
                            },
                          ]}
                        >
                          {opt.label}
                        </Text>
                        {opt.description ? (
                          <Text
                            style={[
                              styles.optionDesc,
                              { color: theme.textSecondary },
                            ]}
                            numberOfLines={1}
                          >
                            {opt.description}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    {isSelected ? (
                      <Icon name="check-circle" size={19} color={BRAND} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  trigger: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  triggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  triggerIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14.5,
    flexShrink: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: StyleSheet.hairlineWidth,
    maxHeight: '72%',
    paddingTop: 10,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetTitle: {
    fontFamily: 'Inter_24pt-Bold',
    fontSize: 18,
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsList: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 14,
    gap: 12,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  optionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTextCol: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 14.5,
  },
  optionDesc: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    marginTop: 2,
  },
});

export default StudioDropdown;
