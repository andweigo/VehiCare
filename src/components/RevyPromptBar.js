import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {
  BRAND,
  STUDIO_INK_DARK,
  STUDIO_VIOLET,
} from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const EFFORT_LEVELS = ['Quick', 'Balanced', 'Deep'];

const SLASH_COMMANDS = [
  {
    key: 'diagnose',
    name: '/diagnose',
    description: 'Run a full symptom check',
    template: 'Please diagnose this issue on my vehicle: ',
  },
  {
    key: 'noise',
    name: '/noise',
    description: 'Identify an unusual sound',
    template: 'I hear an unusual sound coming from my vehicle: ',
  },
  {
    key: 'cost',
    name: '/cost',
    description: 'Estimate repair & parts cost',
    template: 'What is the estimated repair cost for: ',
  },
  {
    key: 'maintenance',
    name: '/maintenance',
    description: 'Check routine service advice',
    template: 'What routine maintenance should I check for: ',
  },
  {
    key: 'warning',
    name: '/warning',
    description: 'Explain a dashboard light',
    template: 'A warning light appeared on my dashboard: ',
  },
];

const SPARK_DOTS = [
  { left: '8%', size: 3, delay: 0, dur: 2200 },
  { left: '20%', size: 2.5, delay: 420, dur: 2600 },
  { left: '34%', size: 3.5, delay: 800, dur: 2400 },
  { left: '49%', size: 2.5, delay: 200, dur: 2100 },
  { left: '63%', size: 3, delay: 950, dur: 2500 },
  { left: '78%', size: 2.5, delay: 560, dur: 2300 },
  { left: '90%', size: 3, delay: 1150, dur: 2700 },
];

const parseSlashToken = text => {
  const m = /(^|\s)\/([\w-]*)$/.exec(text || '');
  if (!m) return null;
  return {
    query: m[2].toLowerCase(),
    start: m.index + m[1].length,
  };
};

const EqualizerBars = React.memo(({ color }) => {
  const b1 = useRef(new Animated.Value(0.35)).current;
  const b2 = useRef(new Animated.Value(0.7)).current;
  const b3 = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const mk = (val, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, {
            toValue: 1,
            duration: 360,
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0.3,
            duration: 360,
            useNativeDriver: true,
          }),
        ]),
      );

    const a1 = mk(b1, 0);
    const a2 = mk(b2, 130);
    const a3 = mk(b3, 260);
    a1.start();
    a2.start();
    a3.start();
    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [b1, b2, b3]);

  return (
    <View style={styles.eqRow}>
      {[b1, b2, b3].map((anim, i) => (
        <Animated.View
          key={i}
          style={[
            styles.eqBar,
            { backgroundColor: color, transform: [{ scaleY: anim }] },
          ]}
        />
      ))}
    </View>
  );
});

const SparkParticles = React.memo(({ active, color }) => {
  const anims = useRef(SPARK_DOTS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (!active) return undefined;

    const loops = anims.map((val, idx) => {
      const cfg = SPARK_DOTS[idx];
      val.setValue(0);
      const loop = Animated.loop(
        Animated.sequence([
          Animated.delay(cfg.delay),
          Animated.timing(val, {
            toValue: 1,
            duration: cfg.dur,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
        ]),
      );
      loop.start();
      return loop;
    });

    return () => {
      loops.forEach(l => l.stop());
    };
  }, [active, anims]);

  if (!active) return null;

  return (
    <View pointerEvents="none" style={styles.sparksLayer}>
      {SPARK_DOTS.map((dot, idx) => {
        const translateY = anims[idx].interpolate({
          inputRange: [0, 1],
          outputRange: [54, -8],
        });
        const opacity = anims[idx].interpolate({
          inputRange: [0, 0.25, 0.75, 1],
          outputRange: [0, 0.85, 0.65, 0],
        });
        return (
          <Animated.View
            key={idx}
            style={[
              styles.sparkDot,
              {
                left: dot.left,
                width: dot.size,
                height: dot.size,
                borderRadius: dot.size / 2,
                backgroundColor: color,
                opacity,
                transform: [{ translateY }],
              },
            ]}
          />
        );
      })}
    </View>
  );
});

/**
 * RevyPromptBar — React Native adaptation of React Bits <PromptBar />.
 * Features floating Sources & Slash-command popovers, Effort depth selector with
 * animated spark wash at Deep effort, attachment chips, animated equalizer mic,
 * and morphing Send/Stop action tile.
 */
const RevyPromptBar = ({
  value = '',
  onChangeText,
  placeholder = 'Ask Revy',
  busy = false,
  onSend,
  onStop,
  inputRef,
  attachments = [],
  onRemoveAttachment,
  onPreviewAttachment,
  isRecording = false,
  recordingLabel = '',
  onToggleRecord,
  onCancelRecord,
  onConfirmRecord,
  onCapturePhoto,
  onPickPhoto,
  onRecordVideo,
  onPickVideo,
  onRecordSound,
  effort = 'Balanced',
  onEffortChange,
  planTier = 'free',
  onLockedEffortPress,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';

  const normalizedPlan = String(planTier || 'free').toLowerCase();
  const isEffortLocked = lvl => {
    if (lvl === 'Deep') return normalizedPlan !== 'premium';
    if (lvl === 'Balanced') return normalizedPlan === 'guest';
    return false;
  };

  const [plusOpen, setPlusOpen] = useState(false);
  const [effortOpen, setEffortOpen] = useState(false);
  const [slashDismissed, setSlashDismissed] = useState(false);
  const inputFocusedRef = useRef(false);
  const inputFocusedBeforeEffortPressRef = useRef(false);

  const menuAnim = useRef(new Animated.Value(0)).current;
  const sendPressScale = useRef(new Animated.Value(1)).current;
  const morphAnim = useRef(new Animated.Value(busy ? 1 : 0)).current;

  const effortIndex = Math.max(0, EFFORT_LEVELS.indexOf(effort));
  const isMaxEffort = effortIndex === EFFORT_LEVELS.length - 1;
  const sparkColor = isDark ? STUDIO_VIOLET : BRAND;

  const slashToken = useMemo(
    () => (slashDismissed ? null : parseSlashToken(value)),
    [value, slashDismissed],
  );

  const openMenu = plusOpen
    ? 'sources'
    : slashToken
    ? 'slash'
    : effortOpen
    ? 'effort'
    : null;

  const filteredCommands = useMemo(() => {
    if (!slashToken) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(c =>
      c.name.slice(1).startsWith(slashToken.query),
    );
  }, [slashToken]);

  const sources = useMemo(
    () => [
      {
        key: 'camera',
        name: 'Take Photo',
        description: 'Capture part or dashboard light',
        icon: 'photo-camera',
        color: BRAND,
        action: onCapturePhoto,
      },
      {
        key: 'gallery',
        name: 'Photo Library',
        description: 'Upload image from device',
        icon: 'photo-library',
        color: isDark ? '#C8F550' : '#16A34A',
        action: onPickPhoto,
      },
      {
        key: 'record_video',
        name: 'Record Video',
        description: `Show motion or sound (up to ${planTier === 'premium' ? 60 : planTier === 'free' ? 30 : 20}s)`,
        icon: 'videocam',
        color: isDark ? '#67D5E8' : '#0284C7',
        action: onRecordVideo,
      },
      {
        key: 'video_library',
        name: 'Video Library',
        description: 'Choose clip from device',
        icon: 'video-library',
        color: isDark ? '#9D8DFF' : '#7C3AED',
        action: onPickVideo,
      },
      {
        key: 'sound',
        name: 'Record Vehicle Sound',
        description: 'Capture engine, brake, or belt noise',
        icon: 'graphic-eq',
        color: BRAND,
        action: onRecordSound || onToggleRecord,
      },
    ],
    [
      isDark,
      onCapturePhoto,
      onPickPhoto,
      onRecordVideo,
      onPickVideo,
      onRecordSound,
      onToggleRecord,
    ],
  );

  useEffect(() => {
    Animated.timing(menuAnim, {
      toValue: openMenu ? 1 : 0,
      duration: 160,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [openMenu, menuAnim]);

  useEffect(() => {
    Animated.timing(morphAnim, {
      toValue: busy ? 1 : 0,
      duration: 220,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [busy, morphAnim]);

  const canSend = value.trim().length > 0 || attachments.length > 0;
  const armed = busy || canSend;

  const fieldBg = isDark ? '#1A1A21' : '#FFFFFF';
  const menuBg = isDark ? '#22222B' : '#FFFFFF';
  const subtlePillBg = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(16,16,20,0.06)';
  const chipBg = isDark ? 'rgba(255,255,255,0.08)' : '#F3F4F6';

  const closeMenus = () => {
    setPlusOpen(false);
    setEffortOpen(false);
  };

  const handleSelectCommand = cmd => {
    const head = slashToken ? value.slice(0, slashToken.start) : value;
    onChangeText?.(`${head}${cmd.template}`);
    setSlashDismissed(true);
    closeMenus();
    inputRef?.current?.focus?.();
  };

  const handleSelectSource = src => {
    closeMenus();
    src.action?.();
  };

  const handleSendPressIn = () => {
    if (!armed) return;
    Animated.spring(sendPressScale, {
      toValue: 0.92,
      useNativeDriver: true,
    }).start();
  };

  const handleSendPressOut = () => {
    Animated.spring(sendPressScale, {
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  const handlePrimaryTilePress = () => {
    if (busy) {
      onStop?.();
      return;
    }
    if (!canSend) return;
    closeMenus();
    onSend?.();
  };

  const morphRotate = morphAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['0deg', '10deg', '0deg'],
  });
  const morphScaleX = morphAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0.88, 1],
  });

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* FLOATING POPOVER MENU ABOVE COMPOSER */}
      {openMenu ? (
        <Animated.View
          style={[
            styles.popover,
            {
              backgroundColor: menuBg,
              shadowColor: isDark ? '#000000' : '#101014',
              opacity: menuAnim,
              transform: [
                {
                  translateY: menuAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [8, 0],
                  }),
                },
                {
                  scale: menuAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.97, 1],
                  }),
                },
              ],
            },
          ]}
        >
          {openMenu === 'effort' ? (
            <View style={styles.effortPopoverBody}>
              <View style={styles.effortHead}>
                <Text style={[styles.effortTitle, { color: theme.textSecondary }]}>
                  Analysis Depth
                </Text>
                <Text
                  style={[
                    styles.effortLevelValue,
                    { color: isMaxEffort ? sparkColor : theme.text },
                  ]}
                >
                  {effort}
                </Text>
              </View>

              <View style={styles.effortEndsRow}>
                <Text style={[styles.effortEndLabel, { color: theme.textSecondary }]}>
                  Faster
                </Text>
                <Text style={[styles.effortEndLabel, { color: theme.textSecondary }]}>
                  Deeper
                </Text>
              </View>

              <View style={[styles.effortTrack, { backgroundColor: subtlePillBg }]}>
                {EFFORT_LEVELS.map((lvl, idx) => {
                  const locked = isEffortLocked(lvl);
                  const selected = idx === effortIndex && !locked;
                  const activeFill =
                    idx === EFFORT_LEVELS.length - 1 ? sparkColor : BRAND;
                  return (
                    <TouchableOpacity
                      key={lvl}
                      testID={`effort-level-${lvl.toLowerCase()}`}
                      activeOpacity={0.82}
                      onPress={() => {
                        const shouldRestoreFocus =
                          inputFocusedBeforeEffortPressRef.current;
                        inputFocusedBeforeEffortPressRef.current = false;
                        if (locked) {
                          setEffortOpen(false);
                          onLockedEffortPress?.(lvl);
                          return;
                        }
                        onEffortChange?.(lvl);
                        setEffortOpen(false);
                        if (shouldRestoreFocus) {
                          requestAnimationFrame(() => inputRef?.current?.focus?.());
                        }
                      }}
                      style={[
                        styles.effortStepBtn,
                        selected && { backgroundColor: activeFill },
                        locked && { opacity: 0.62 },
                      ]}
                    >
                      <View style={styles.effortStepInner}>
                        <Text
                          style={[
                            styles.effortStepText,
                            {
                              color: selected ? STUDIO_INK_DARK : theme.textSecondary,
                            },
                          ]}
                        >
                          {lvl}
                        </Text>
                        {locked ? (
                          <Icon
                            name="lock"
                            size={11}
                            color={theme.muted}
                            style={{ marginLeft: 3 }}
                          />
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.effortPlanHint, { color: theme.muted }]}>
                {normalizedPlan === 'premium'
                  ? 'All analysis depths unlocked on Premium.'
                  : normalizedPlan === 'guest'
                  ? 'Guest uses Quick mode. Sign in for Balanced or upgrade to Premium for Deep.'
                  : 'Free includes Quick & Balanced. Upgrade to Premium for Deep analysis.'}
              </Text>
            </View>
          ) : openMenu === 'sources' ? (
            <View>
              {sources.map((src, idx) => (
                <TouchableOpacity
                  key={src.key}
                  activeOpacity={0.75}
                  onPress={() => handleSelectSource(src)}
                  style={[
                    styles.menuRow,
                    idx < sources.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: theme.border,
                    },
                  ]}
                >
                  <View style={[styles.menuIconWrap, { backgroundColor: subtlePillBg }]}>
                    <Icon name={src.icon} size={17} color={src.color} />
                  </View>
                  <View style={styles.menuTextCol}>
                    <Text style={[styles.menuRowName, { color: theme.text }]}>
                      {src.name}
                    </Text>
                    <Text
                      style={[styles.menuRowDesc, { color: theme.textSecondary }]}
                      numberOfLines={1}
                    >
                      {src.description}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View>
              {filteredCommands.length === 0 ? (
                <Text style={[styles.emptyMenuText, { color: theme.textSecondary }]}>
                  No matching commands
                </Text>
              ) : (
                filteredCommands.map((cmd, idx) => (
                  <TouchableOpacity
                    key={cmd.key}
                    activeOpacity={0.75}
                    onPress={() => handleSelectCommand(cmd)}
                    style={[
                      styles.menuRow,
                      idx < filteredCommands.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.slashName, { color: BRAND }]}>
                      {cmd.name}
                    </Text>
                    <Text
                      style={[styles.menuRowDesc, { color: theme.textSecondary, flex: 1 }]}
                      numberOfLines={1}
                    >
                      {cmd.description}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}
        </Animated.View>
      ) : null}

      {/* COMPOSER FIELD */}
      <View
        style={[
          styles.field,
          {
            backgroundColor: fieldBg,
            shadowColor: isDark ? '#000000' : '#101014',
            shadowOpacity: isDark ? 0.35 : 0.08,
          },
          isMaxEffort && {
            borderWidth: 1,
            borderColor: isDark
              ? 'rgba(157, 141, 255, 0.34)'
              : 'rgba(255, 93, 46, 0.32)',
          },
        ]}
      >
        {/* Subtle Max-Effort Glow Wash + Drifting Sparks */}
        {isMaxEffort ? (
          <View
            pointerEvents="none"
            style={[
              styles.sparkWash,
              {
                backgroundColor: isDark
                  ? 'rgba(157, 141, 255, 0.10)'
                  : 'rgba(255, 93, 46, 0.06)',
              },
            ]}
          />
        ) : null}
        <SparkParticles active={isMaxEffort} color={sparkColor} />

        {/* ATTACHMENT CHIPS */}
        {attachments.length > 0 ? (
          <View style={styles.chipsRow}>
            {attachments.map(att => (
              <TouchableOpacity
                key={att.id}
                activeOpacity={0.82}
                onPress={() => onPreviewAttachment?.(att)}
                style={[styles.chip, { backgroundColor: chipBg }]}
              >
                {att.type === 'image' && att.uri ? (
                  <Image source={{ uri: att.uri }} style={styles.chipThumb} />
                ) : (
                  <Icon
                    name={
                      att.type === 'video'
                        ? 'videocam'
                        : att.type === 'audio'
                        ? 'graphic-eq'
                        : 'insert-drive-file'
                    }
                    size={13}
                    color={BRAND}
                  />
                )}
                <Text
                  style={[styles.chipName, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {att.name}
                </Text>
                <TouchableOpacity
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  onPress={() => onRemoveAttachment?.(att)}
                  style={styles.chipClose}
                  accessibilityLabel={`Remove ${att.name}`}
                >
                  <Icon name="close" size={12} color={theme.textSecondary} />
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        {/* LIVE RECORDING INLINE ROW OR MULTILINE INPUT */}
        {isRecording ? (
          <View style={styles.recordingInlineRow}>
            <View style={styles.recordingDot} />
            <Text style={[styles.recordingText, { color: theme.text }]}>
              Recording vehicle sound · {recordingLabel || '0:00'}
            </Text>
            <TouchableOpacity
              style={[styles.recMiniBtn, { backgroundColor: 'rgba(239,68,68,0.14)' }]}
              onPress={onCancelRecord}
              activeOpacity={0.8}
            >
              <Icon name="delete-outline" size={16} color="#EF4444" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.recMiniBtn, { backgroundColor: BRAND }]}
              onPress={onConfirmRecord}
              activeOpacity={0.8}
            >
              <Icon name="check" size={16} color={STUDIO_INK_DARK} />
            </TouchableOpacity>
          </View>
        ) : (
          <>
          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={txt => {
              onChangeText?.(txt);
              setSlashDismissed(false);
              closeMenus();
            }}
            onFocus={() => {
              inputFocusedRef.current = true;
              closeMenus();
            }}
            onBlur={() => {
              inputFocusedRef.current = false;
            }}
            placeholder={placeholder}
            placeholderTextColor={theme.placeholder || theme.textSecondary}
            style={[styles.input, { color: theme.text }]}
            multiline
            maxLength={MAX_PROMPT_LENGTH}
            returnKeyType="send"
            onSubmitEditing={handlePrimaryTilePress}
          />
          {value.length >= PROMPT_COUNTER_FROM && (
            <Text
              style={[
                styles.charCounter,
                { color: value.length >= MAX_PROMPT_LENGTH ? '#E5484D' : theme.textSecondary },
              ]}
              accessibilityLiveRegion="polite"
            >
              {value.length >= MAX_PROMPT_LENGTH
                ? `Limit reached (${MAX_PROMPT_LENGTH} characters)`
                : `${value.length}/${MAX_PROMPT_LENGTH}`}
            </Text>
          )}
          </>
        )}

        {/* BOTTOM TOOLBAR */}
        <View style={styles.toolbar}>
          {/* + Sources Trigger */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => {
              setEffortOpen(false);
              setPlusOpen(v => !v);
            }}
            style={[
              styles.toolBtn,
              plusOpen && { backgroundColor: subtlePillBg },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Attach photo, video or sound"
          >
            <Icon
              name={plusOpen ? 'close' : 'add'}
              size={19}
              color={plusOpen ? theme.text : theme.textSecondary}
            />
          </TouchableOpacity>

          {/* Effort Depth Picker */}
          <TouchableOpacity
            activeOpacity={0.78}
            onPressIn={() => {
              inputFocusedBeforeEffortPressRef.current = inputFocusedRef.current;
            }}
            onPress={() => {
              setPlusOpen(false);
              setEffortOpen(v => !v);
            }}
            style={[
              styles.pickBtn,
              effortOpen && { backgroundColor: subtlePillBg },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Select analysis depth"
          >
            <Icon
              name="auto-awesome"
              size={14}
              color={isMaxEffort ? sparkColor : theme.textSecondary}
            />
            <Text
              style={[
                styles.pickText,
                { color: isMaxEffort ? sparkColor : theme.textSecondary },
              ]}
            >
              {effort}
            </Text>
          </TouchableOpacity>

          {/* Slash Command Quick Trigger */}
          <TouchableOpacity
            activeOpacity={0.78}
            onPress={() => {
              setPlusOpen(false);
              setEffortOpen(false);
              setSlashDismissed(false);
              if (!value.endsWith('/')) {
                onChangeText?.(value ? `${value.trimEnd()} /` : '/');
              }
            }}
            style={styles.pickBtn}
            accessibilityRole="button"
            accessibilityLabel="Quick commands"
          >
            <Text style={[styles.slashTrigger, { color: theme.textSecondary }]}>/</Text>
          </TouchableOpacity>

          <View style={styles.spacer} />

          {/* Mic / Equalizer Trigger */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={onToggleRecord}
            style={[
              styles.toolBtn,
              isRecording && { backgroundColor: 'rgba(239, 68, 68, 0.16)' },
            ]}
            accessibilityRole="button"
            accessibilityLabel={isRecording ? 'Stop recording' : 'Record vehicle sound'}
          >
            {isRecording ? (
              <EqualizerBars color="#EF4444" />
            ) : (
              <Icon name="mic-none" size={19} color={theme.textSecondary} />
            )}
          </TouchableOpacity>

          {/* Morphing Send / Stop Action Tile */}
          <Animated.View style={{ transform: [{ scale: sendPressScale }] }}>
            <Pressable
              testID={busy ? 'revy-stop-button' : 'revy-send-button'}
              disabled={!armed}
              onPressIn={handleSendPressIn}
              onPressOut={handleSendPressOut}
              onPress={handlePrimaryTilePress}
              style={[
                styles.sendTile,
                {
                  backgroundColor: busy
                    ? isDark
                      ? '#FFFFFF'
                      : '#101014'
                    : armed
                    ? BRAND
                    : subtlePillBg,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={busy ? 'Stop response' : 'Send message'}
            >
              <Animated.View
                style={{
                  transform: [{ rotate: morphRotate }, { scaleX: morphScaleX }],
                }}
              >
                <Icon
                  name={busy ? 'stop' : 'arrow-upward'}
                  size={17}
                  color={
                    busy
                      ? isDark
                        ? '#101014'
                        : '#FFFFFF'
                      : armed
                      ? STUDIO_INK_DARK
                      : theme.textSecondary
                  }
                />
              </Animated.View>
            </Pressable>
          </Animated.View>
        </View>
      </View>
    </View>
  );
};

// Keep in sync with the server limits (Laravel symptoms max:2000); 1000 keeps prompts and token use small.
export const MAX_PROMPT_LENGTH = 1000;
const PROMPT_COUNTER_FROM = 800;

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 12,
    position: 'relative',
  },
  popover: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: '100%',
    marginBottom: 8,
    borderRadius: 18,
    padding: 6,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 20,
    elevation: 12,
    zIndex: 20,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 11,
  },
  menuIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextCol: {
    flex: 1,
    minWidth: 0,
  },
  menuRowName: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13.5,
  },
  menuRowDesc: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
    marginTop: 1,
  },
  slashName: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
    minWidth: 94,
  },
  emptyMenuText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12.5,
    padding: 12,
    textAlign: 'center',
  },
  effortPopoverBody: {
    padding: 10,
  },
  effortHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  effortTitle: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12.5,
  },
  effortLevelValue: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 13,
  },
  effortEndsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  effortEndLabel: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
  },
  effortTrack: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 3,
    gap: 4,
  },
  effortStepBtn: {
    flex: 1,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  effortStepInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  effortStepText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  effortPlanHint: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11,
    lineHeight: 15.5,
    marginTop: 9,
  },
  field: {
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    overflow: 'hidden',
    position: 'relative',
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 16,
    elevation: 4,
  },
  sparkWash: {
    ...StyleSheet.absoluteFill,
  },
  sparksLayer: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  sparkDot: {
    position: 'absolute',
    bottom: 0,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 28,
    paddingLeft: 8,
    paddingRight: 6,
    borderRadius: 10,
    gap: 6,
    maxWidth: 190,
  },
  chipThumb: {
    width: 18,
    height: 18,
    borderRadius: 4,
  },
  chipName: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 11.5,
    flexShrink: 1,
  },
  chipClose: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14.5,
    lineHeight: 21,
    minHeight: 28,
    maxHeight: 112,
    paddingVertical: 2,
    paddingHorizontal: 0,
    marginBottom: 8,
  },
  charCounter: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 11.5,
    textAlign: 'right',
    marginTop: -4,
    marginBottom: 6,
  },
  recordingInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 34,
    marginBottom: 8,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  recordingText: {
    flex: 1,
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 13,
  },
  recMiniBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  toolBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 30,
    paddingHorizontal: 9,
    borderRadius: 10,
    gap: 5,
  },
  pickText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 12,
  },
  slashTrigger: {
    fontFamily: 'Inter_18pt-Bold',
    fontSize: 14,
  },
  spacer: {
    flex: 1,
  },
  sendTile: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2.5,
    height: 14,
  },
  eqBar: {
    width: 2.5,
    height: 14,
    borderRadius: 2,
  },
});

export default React.memo(RevyPromptBar);
