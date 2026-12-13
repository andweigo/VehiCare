import React from 'react';
import { Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import AppErrorBoundary from '../src/components/AppErrorBoundary';

describe('AppErrorBoundary', () => {
  it('shows a recovery screen on a render crash and remounts children on retry', () => {
    let shouldThrow = true;
    const Child = () => {
      if (shouldThrow) throw new Error('boom');
      return <Text>healthy</Text>;
    };
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

    let tree;
    act(() => {
      tree = renderer.create(<AppErrorBoundary><Child /></AppErrorBoundary>);
    });
    expect(JSON.stringify(tree.toJSON())).toContain('Something went wrong');

    shouldThrow = false;
    const retry = tree.root.findByProps({ accessibilityLabel: 'Try again' });
    act(() => retry.props.onPress());
    expect(JSON.stringify(tree.toJSON())).toContain('healthy');

    spy.mockRestore();
  });
});
