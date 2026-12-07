import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import vehicleApi from '../api/vehicleApi';
import useSafeBottomPadding from '../hooks/useSafeBottomInset';
import { BRAND, STUDIO_INK_DARK, STUDIO_PAPER } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const toDateInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
};

const isValidDateInput = (value) => {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const MaintenanceRecordModal = ({
  visible,
  vehicleId,
  record = null,
  initialStatus = 'pending',
  onClose,
  onSaved,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';
  const safeBottomPadding = useSafeBottomPadding(16, 12);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTitle(record?.title || '');
    setDescription(record?.description || record?.notes || '');
    setDueDate(toDateInput(record?.due_date));
    setStatus(record?.status || initialStatus);
    setError('');
  }, [visible, record, initialStatus]);

  const save = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Enter a task or service name.');
      return;
    }
    if (!isValidDateInput(dueDate)) {
      setError('Use YYYY-MM-DD for the date, or leave it blank.');
      return;
    }
    if (!vehicleId) {
      setError('Select a vehicle before saving maintenance.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        ...(record ? {} : { vehicle_id: Number(vehicleId) }),
        title: cleanTitle,
        description: description.trim() || null,
        service_type: record?.service_type || 'General Inspection',
        status,
        due_date: dueDate ? `${dueDate}T00:00:00.000Z` : null,
        performed_at:
          status === 'completed'
            ? record?.performed_at || new Date().toISOString()
            : null,
      };
      const result = record?.id
        ? await vehicleApi.updateMaintenanceRecord(record.id, payload)
        : await vehicleApi.createMaintenanceRecord(payload);
      onSaved?.(result?.data || result);
      onClose?.();
    } catch (saveError) {
      setError(
        saveError?.response?.data?.message ||
          'Could not save this maintenance record. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const activePillBg = isDark ? STUDIO_PAPER : '#101014';
  const activePillInk = isDark ? STUDIO_INK_DARK : '#FFFFFF';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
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

          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: theme.muted }]}>
                MAINTENANCE LOG
              </Text>
              <Text style={[styles.heading, { color: theme.text }]}>
                {record
                  ? 'Edit entry'
                  : status === 'pending'
                  ? 'Schedule service'
                  : 'Log service'}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: theme.subtleFill }]}
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="Close maintenance form"
            >
              <Icon name="close" size={18} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <Text style={[styles.label, { color: theme.muted }]}>
              TASK OR SERVICE
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Engine oil change"
              placeholderTextColor={theme.placeholder}
              style={[
                styles.input,
                { color: theme.text, backgroundColor: theme.surface },
              ]}
              maxLength={255}
              accessibilityLabel="Maintenance task or service name"
            />

            <Text style={[styles.label, { color: theme.muted }]}>STATUS</Text>
            <View
              style={[styles.statusTrack, { backgroundColor: theme.surface }]}
            >
              {[
                { value: 'pending', label: 'Scheduled' },
                { value: 'completed', label: 'Completed' },
              ].map((option) => {
                const selected = status === option.value;
                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.statusOption,
                      selected && { backgroundColor: activePillBg },
                    ]}
                    onPress={() => setStatus(option.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                  >
                    <Text
                      style={[
                        styles.statusOptionText,
                        { color: selected ? activePillInk : theme.textSecondary },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.label, { color: theme.muted }]}>
              DUE DATE (OPTIONAL)
            </Text>
            <TextInput
              value={dueDate}
              onChangeText={setDueDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={theme.placeholder}
              style={[
                styles.input,
                { color: theme.text, backgroundColor: theme.surface },
              ]}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
              accessibilityLabel="Maintenance due date"
            />

            <Text style={[styles.label, { color: theme.muted }]}>
              NOTES (OPTIONAL)
            </Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Parts used, mileage, or shop notes"
              placeholderTextColor={theme.placeholder}
              style={[
                styles.input,
                styles.notesInput,
                { color: theme.text, backgroundColor: theme.surface },
              ]}
              multiline
              maxLength={2000}
              accessibilityLabel="Maintenance notes"
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <TouchableOpacity
              style={[styles.saveButton, { backgroundColor: BRAND }]}
              onPress={save}
              disabled={saving}
              activeOpacity={0.86}
            >
              {saving ? (
                <ActivityIndicator color={STUDIO_INK_DARK} />
              ) : (
                <Text style={styles.saveText}>
                  {record
                    ? 'Save changes'
                    : status === 'pending'
                    ? 'Schedule task'
                    : 'Save record'}
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    overflow: 'hidden',
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  eyebrow: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  heading: {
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
  content: {
    padding: 20,
    paddingBottom: 32,
  },
  label: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 7,
    marginTop: 14,
  },
  input: {
    minHeight: 48,
    borderRadius: 16,
    paddingHorizontal: 15,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14.5,
  },
  notesInput: {
    minHeight: 88,
    paddingTop: 13,
    textAlignVertical: 'top',
  },
  statusTrack: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
  },
  statusOption: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusOptionText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  error: {
    color: '#EF4444',
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 13,
    marginTop: 12,
  },
  saveButton: {
    height: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  saveText: {
    color: STUDIO_INK_DARK,
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14.5,
  },
});

export default MaintenanceRecordModal;
