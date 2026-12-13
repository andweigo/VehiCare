import React from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import renderer, { act } from 'react-test-renderer';
import CancelRequestModal from '../src/components/CancelRequestModal';

jest.mock('../src/theme/ThemeContext', () => ({
  useTheme: () => ({
    theme: {
      name: 'dark',
      border: '#292929',
      text: '#FFFFFF',
      textSecondary: '#8E8E93',
      placeholder: '#8E8E93',
      subtleFill: '#1E1E25',
    },
  }),
}));

describe('CancelRequestModal layout', () => {
  it('keeps the reason field scrollable and actions accessible in the keyboard-aware sheet', () => {
    let tree;
    act(() => {
      tree = renderer.create(
        <CancelRequestModal
          visible
          kind="subscription"
          referenceNumber="VC-TEST-1"
          onSubmit={jest.fn()}
          onClose={jest.fn()}
        />,
      );
    });

    const sheet = tree.root.findByType(KeyboardAvoidingView);
    const body = sheet.findByType(ScrollView);

    expect(sheet.props.style).toEqual(
      expect.objectContaining({ flex: 1, justifyContent: 'flex-end' }),
    );
    expect(sheet.props.behavior).toBe('position');
    expect(sheet.props.contentContainerStyle).toEqual(
      expect.objectContaining({ flex: 1, justifyContent: 'flex-end' }),
    );
    expect(body.findByType(TextInput)).toBeDefined();
    expect(body.findAllByType(TouchableOpacity)).toHaveLength(0);
    expect(sheet.findAllByType(TouchableOpacity)).toHaveLength(2);
    expect(
      tree.root.findAllByType(Text).some(node => node.props.children === 'CANCEL SUBSCRIPTION'),
    ).toBe(true);
    expect(
      tree.root.findAllByType(Text).some(node => node.props.children === 'Keep plan'),
    ).toBe(true);
  });
});
