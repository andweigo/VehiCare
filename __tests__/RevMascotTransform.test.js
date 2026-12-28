import React from 'react';
import { StyleSheet } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import RevMascot from '../src/components/RevMascot';

// React Native crashes in debug builds when a view's transform changes from a list to undefined.
it('keeps a transform list when the mascot stops moving', () => {
  let tree;
  act(() => { tree = renderer.create(<RevMascot animated />); });
  act(() => { tree.update(<RevMascot animated={false} />); });
  expect(StyleSheet.flatten(tree.toJSON().props.style).transform).toEqual([]);
  act(() => { tree.unmount(); });
});
