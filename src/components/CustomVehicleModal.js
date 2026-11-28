import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { BRAND, STUDIO_INK_DARK } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const CustomVehicleModal = ({
  visible,
  brand,
  model,
  year,
  error,
  onBrandChange,
  onModelChange,
  onYearChange,
  onSave,
  onCancel,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates?.height || 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      transparent
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />

        <View style={[styles.sheetWrapper, { bottom: keyboardHeight }]}>
          <SafeAreaView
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
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.headerRow}>
                <View>
                  <Text style={[styles.eyebrow, { color: theme.muted }]}>
                    CUSTOM PROFILE
                  </Text>
                  <Text style={[styles.title, { color: theme.text }]}>
                    Add custom vehicle
                  </Text>
                </View>
                <Pressable
                  style={[styles.closeBtn, { backgroundColor: theme.subtleFill }]}
                  onPress={onCancel}
                >
                  <Icon name="close" size={18} color={theme.textSecondary} />
                </Pressable>
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.muted }]}>BRAND</Text>
                <TextInput
                  value={brand}
                  onChangeText={onBrandChange}
                  style={[
                    styles.input,
                    { backgroundColor: theme.surface, color: theme.text },
                  ]}
                  placeholder="e.g. Toyota, Yamaha"
                  placeholderTextColor={theme.placeholder}
                  returnKeyType="next"
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.muted }]}>MODEL</Text>
                <TextInput
                  value={model}
                  onChangeText={onModelChange}
                  style={[
                    styles.input,
                    { backgroundColor: theme.surface, color: theme.text },
                  ]}
                  placeholder="e.g. Vios, NMAX 155"
                  placeholderTextColor={theme.placeholder}
                  returnKeyType="next"
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.muted }]}>YEAR</Text>
                <TextInput
                  value={year}
                  onChangeText={onYearChange}
                  style={[
                    styles.input,
                    { backgroundColor: theme.surface, color: theme.text },
                  ]}
                  placeholder="e.g. 2023"
                  placeholderTextColor={theme.placeholder}
                  keyboardType="numeric"
                  maxLength={4}
                  returnKeyType="done"
                />
              </View>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <View style={styles.actions}>
                <TouchableOpacity
                  style={[styles.button, { backgroundColor: theme.subtleFill }]}
                  onPress={onCancel}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.cancelText, { color: theme.text }]}>
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.button, { backgroundColor: BRAND }]}
                  onPress={onSave}
                  activeOpacity={0.86}
                >
                  <Text style={styles.saveText}>Save</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </SafeAreaView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  sheetWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    maxHeight: '85%',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 26,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  title: {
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
  field: {
    marginBottom: 15,
  },
  label: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 7,
  },
  input: {
    width: '100%',
    height: 50,
    borderRadius: 16,
    paddingHorizontal: 15,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14.5,
  },
  errorText: {
    color: '#EF4444',
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13,
    marginBottom: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  button: {
    flex: 1,
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    color: STUDIO_INK_DARK,
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
  },
  cancelText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14,
  },
});

export default CustomVehicleModal;
