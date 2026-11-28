import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import useDashboardGreeting from '../hooks/useDashboardGreeting';
import { useTheme } from '../theme/ThemeContext';
import RevMascot from './RevMascot';

const DashboardGreeting = ({ pose = 'wave', onAvatarPress }) => {
  const { theme } = useTheme();
  const { greetingPrefix, userName } = useDashboardGreeting();

  const AvatarWrapper = onAvatarPress ? TouchableOpacity : View;
  const avatarProps = onAvatarPress
    ? { activeOpacity: 0.78, onPress: onAvatarPress }
    : {};

  return (
    <View style={styles.container}>
      <AvatarWrapper {...avatarProps} style={styles.avatarWrap}>
        <RevMascot pose={pose} size={40} />
      </AvatarWrapper>

      <View style={styles.textCol}>
        <Text
          style={[styles.userLine, { color: theme.textSecondary }]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {greetingPrefix || 'Good morning'}
        </Text>
        <Text
          style={[styles.greetingTitle, { color: theme.text }]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {userName || 'Welcome to VehiCare'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
    paddingRight: 10,
  },
  avatarWrap: {
    marginRight: 12,
    flexShrink: 0,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  userLine: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    lineHeight: 15,
  },
  greetingTitle: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: -0.3,
    marginTop: 2,
  },
});

export default React.memo(DashboardGreeting);
