import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BRAND } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import RevMascot from './RevMascot';
import ThoughtLine from './ThoughtLine';
import { pickThinkingSteps } from '../utils/thinkingSteps';

const AiThinkingBubble = ({ working = true, prompt = {} }) => {
  const { theme } = useTheme();
  const [stepCount, setStepCount] = useState(1);
  const { text, hasImage, hasVideo, hasAudio, vehicleName, lastAssistantText } = prompt;
  const THINKING_STEPS = useMemo(
    () => pickThinkingSteps({ text, hasImage, hasVideo, hasAudio, vehicleName, lastAssistantText }),
    [text, hasImage, hasVideo, hasAudio, vehicleName, lastAssistantText],
  );

  useEffect(() => {
    if (!working) return undefined;
    setStepCount(1);
    const interval = setInterval(() => {
      setStepCount(prev =>
        prev < THINKING_STEPS.length ? prev + 1 : prev,
      );
    }, 2000);

    return () => clearInterval(interval);
  }, [working, THINKING_STEPS]);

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
