import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BRAND } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';

const OnboardingPagination = React.memo(({ currentIndex, total }) => {
  const { theme } = useTheme();

  return (
    <View style={styles.container}>
      {Array.from({ length: total }).map((_, index) => {
        const isActive = index === currentIndex;
        return (
          <View
            key={`dot-${index}`}
            style={[
              styles.dot,
              {
                width: isActive ? 26 : 7,
                backgroundColor: isActive ? BRAND : theme.subtleFillStrong || theme.border,
              },
            ]}
          />
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    height: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 7,
  },
  dot: {
    height: 6,
    borderRadius: 999,
  },
});

export default OnboardingPagination;
