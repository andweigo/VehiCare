import React from 'react';
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { BRAND } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import SplitScreenHeader from './SplitScreenHeader';

const Block = ({ block, theme }) => {
  switch (block.type) {
    case 'p':
      return (
        <Text style={[styles.paragraph, { color: theme.textSecondary }]}>
          {block.text}
        </Text>
      );

    case 'ul':
      return (
        <View style={styles.list}>
          {block.items.map((item) => (
            <View key={item} style={styles.bulletRow}>
              <View style={[styles.bullet, { backgroundColor: BRAND }]} />
              <Text style={[styles.bulletText, { color: theme.textSecondary }]}>
                {item}
              </Text>
            </View>
          ))}
        </View>
      );

    case 'note':
      return (
        <View
          style={[
            styles.note,
            { backgroundColor: theme.surface, borderLeftColor: BRAND },
          ]}
        >
          <Text style={[styles.noteText, { color: theme.text }]}>
            {block.text}
          </Text>
        </View>
      );

    case 'kv':
      return (
        <View style={[styles.kvStrip, { borderTopColor: theme.border }]}>
          {block.items.map(([label, getValue]) => (
            <View
              key={label}
              style={[styles.kvRow, { borderBottomColor: theme.border }]}
            >
              <Text style={[styles.kvLabel, { color: theme.muted }]}>
                {label}
              </Text>
              <Text style={[styles.kvValue, { color: theme.text }]}>
                {typeof getValue === 'function' ? getValue() : getValue}
              </Text>
            </View>
          ))}
        </View>
      );

    case 'table':
      return (
        <View style={[styles.table, { backgroundColor: theme.surface }]}>
          <View
            style={[styles.tableRow, { borderBottomColor: theme.border }]}
          >
            {block.head.map((cell) => (
              <Text key={cell} style={[styles.tableHead, { color: theme.muted }]}>
                {cell}
              </Text>
            ))}
          </View>
          {block.rows.map((row) => (
            <View
              key={row[0]}
              style={[
                styles.tableRow,
                { borderTopColor: theme.border, borderTopWidth: StyleSheet.hairlineWidth },
              ]}
            >
              {row.map((cell, index) => (
                <Text
                  key={`${row[0]}-${index}`}
                  style={[
                    styles.tableCell,
                    { color: index === 0 ? theme.text : theme.textSecondary },
                  ]}
                >
                  {cell}
                </Text>
              ))}
            </View>
          ))}
        </View>
      );

    default:
      return null;
  }
};

const LegalDocumentView = ({
  document,
  navigation,
  onOpenOther = null,
  otherLabel = null,
}) => {
  const { theme } = useTheme();
  const isDark = theme?.name === 'dark';

  const goBack = () => {
    if (navigation?.canGoBack?.()) navigation.goBack();
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.background}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <SplitScreenHeader
          onBack={goBack}
          topLabel="Legal"
          bottomLabel={document.title}
          compact
        />

        <Text style={[styles.metaLine, { color: theme.muted }]}>
          Version {document.version} · Effective {document.effectiveDate}
        </Text>

        <Text style={[styles.intro, { color: theme.textSecondary }]}>
          {document.intro}
        </Text>

        {document.sections.map((section) => (
          <View
            key={section.id}
            style={[styles.section, { borderTopColor: theme.border }]}
          >
            <Text
              style={[
                styles.sectionTitle,
                { color: section.emphasis ? BRAND : theme.text },
              ]}
              accessibilityRole="header"
            >
              {section.title}
            </Text>
            {section.blocks.map((block, index) => (
              <Block key={`${section.id}-${index}`} block={block} theme={theme} />
            ))}

            {section.linkToPrivacy && onOpenOther ? (
              <TouchableOpacity
                onPress={onOpenOther}
                style={styles.linkButton}
                accessibilityRole="link"
                accessibilityLabel={otherLabel}
              >
                <Text style={[styles.linkButtonText, { color: BRAND }]}>
                  {otherLabel}
                </Text>
                <Icon name="chevron-right" size={18} color={BRAND} />
              </TouchableOpacity>
            ) : null}
          </View>
        ))}

        <Text style={[styles.disclaimer, { color: theme.muted }]}>
          This document describes the app as implemented on the effective date and is not legal advice.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 48,
  },
  metaLine: {
    fontFamily: 'Inter_18pt-Medium',
    fontSize: 12,
    marginBottom: 14,
  },
  intro: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14.5,
    lineHeight: 22,
    marginBottom: 20,
  },
  section: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 18,
    marginBottom: 18,
  },
  sectionTitle: {
    fontFamily: 'Inter_24pt-SemiBold',
    fontSize: 17.5,
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  paragraph: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 8,
  },
  list: { marginBottom: 8 },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 6,
    gap: 10,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 8,
  },
  bulletText: {
    flex: 1,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 14,
    lineHeight: 21,
  },
  note: {
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 13,
    marginBottom: 12,
  },
  noteText: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 20,
  },
  kvStrip: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginBottom: 10,
  },
  kvRow: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  kvLabel: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 11,
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  kvValue: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13.5,
    lineHeight: 19,
  },
  table: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 10,
  },
  tableRow: { flexDirection: 'row' },
  tableHead: {
    flex: 1,
    padding: 11,
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 11,
    letterSpacing: 0.5,
  },
  tableCell: {
    flex: 1,
    padding: 11,
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 13,
    lineHeight: 19,
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 42,
    marginTop: 4,
  },
  linkButtonText: {
    fontFamily: 'Inter_18pt-SemiBold',
    fontSize: 14.5,
  },
  disclaimer: {
    fontFamily: 'Inter_18pt-Regular',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 18,
  },
});

export default LegalDocumentView;
