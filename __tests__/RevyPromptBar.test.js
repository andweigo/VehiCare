import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { TextInput } from 'react-native';
import RevyPromptBar from '../src/components/RevyPromptBar';

describe('RevyPromptBar', () => {
  it('keeps a focused input active when switching to Quick analysis', () => {
    const inputRef = React.createRef();
    const onEffortChange = jest.fn();
    const originalRequestAnimationFrame = global.requestAnimationFrame;
    global.requestAnimationFrame = callback => callback();

    let component;
    try {
      act(() => {
        component = renderer.create(
          <RevyPromptBar
            inputRef={inputRef}
            value=""
            onChangeText={jest.fn()}
            onEffortChange={onEffortChange}
            effort="Balanced"
          />,
        );
      });

      const focus = jest.fn();
      inputRef.current.focus = focus;

      act(() => {
        component.root.findByType(TextInput).props.onFocus();
        const effortPicker = component.root.findByProps({
          accessibilityLabel: 'Select analysis depth',
        });
        effortPicker.props.onPressIn();
        effortPicker.props.onPress();
      });

      act(() => {
        component.root.findByType(TextInput).props.onBlur();
        component.root.findByProps({ testID: 'effort-level-quick' }).props.onPress();
      });

      expect(onEffortChange).toHaveBeenCalledWith('Quick');
      expect(component.root.findByType(TextInput)).toBeDefined();
      expect(focus).toHaveBeenCalled();
    } finally {
      if (component) act(() => component.unmount());
      global.requestAnimationFrame = originalRequestAnimationFrame;
    }
  });
});
