import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BRAND } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import RevMascot from './RevMascot';
import ThoughtLine from './ThoughtLine';

const THINKING_STEPS = [
  'Reading your vehicle symptoms',
  'Checking your active vehicle profile',
  'Analyzing likely mechanical causes',
  'Preparing clear next steps',
];

const AiThinkingBubble = ({ working = true }) => {
  const { theme } = useTheme();
  const [stepCount, setStepCount] = useState(1);

  useEffect(() => {
    if (!working) return undefined;
    setStepCount(1);
    const interval = setInterval(() => {
      setStepCount(prev =>
        prev < THINKING_STEPS.length ? prev + 1 : prev,
      );
    }, 2000);

    return () => clearInterval(interval);
  }, [working]);

  return (
    <View style={styles.assistantContainer}>
      <View style={styles.avatarWrap}>
        <RevMascot pose="scan" size={30} />
      </View>

      <View style={styles.assistantBody}>
        <ThoughtLine
          working={working}
          steps={THINKING_STEPS.slice(0, stepCount)}
          label="Revy is thinking…"
          doneLabel="Thought for"
          glyph="sparkle"
          color={theme.text}
          glyphColor={theme.accent || BRAND}
          fontSize={14}
          breathPeriod={1.6}
          breathDepth={0.45}
          settleDuration={350}
          collapsible
          collapseOnSettle
          showTimer
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  assistantContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 18,
    paddingRight: 24,
  },
  avatarWrap: {
    marginRight: 11,
    marginTop: 2,
  },
  assistantBody: {
    flex: 1,
    paddingTop: 5,
  },
});

export default AiThinkingBubble;
