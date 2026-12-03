import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import DeleteAccountModal from '../src/components/DeleteAccountModal';

const mockDeleteAccount = jest.fn();
let mockAuthState = {
  user: {
    id: 42,
    email: 'rider@example.com',
    auth_provider: 'email',
  },
  deleteAccount: mockDeleteAccount,
};

jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

jest.mock('../src/theme/ThemeContext', () => ({
  useTheme: () => ({
    theme: {
      name: 'dark',
      background: '#0D0D10',
      surface: '#16161B',
      subtleFill: '#222228',
      border: '#2B2B33',
      text: '#FFFFFF',
      textSecondary: '#A1A1AA',
      muted: '#71717A',
      placeholder: '#71717A',
    },
    themeName: 'dark',
  }),
}));

const findButtonByLabel = (root, label) => {
  const textNode = root
    .findAllByType(Text)
    .find(node => node.props.children === label);
  if (!textNode) return null;
  let current = textNode.parent;
  while (current && current.type !== TouchableOpacity) {
    current = current.parent;
  }
  return current;
};

describe('DeleteAccountModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthState = {
      user: {
        id: 42,
        email: 'rider@example.com',
        auth_provider: 'email',
      },
      deleteAccount: mockDeleteAccount,
    };
  });

  it('requires password and DELETE confirmation for email accounts before submitting', async () => {
    mockDeleteAccount.mockResolvedValue({ status: 'success' });
    const onClose = jest.fn();
    const onDeleted = jest.fn();

    let tree;
    act(() => {
      tree = renderer.create(
        <DeleteAccountModal
          visible
          onClose={onClose}
          onDeleted={onDeleted}
        />,
      );
    });

    const root = tree.root;
    const deleteBtnInitial = findButtonByLabel(root, 'Delete account');
    expect(deleteBtnInitial.props.disabled).toBe(true);

    const passwordInput = root.findByProps({
      testID: 'delete-account-password-input',
    });
    const confirmInput = root.findByProps({
      testID: 'delete-account-confirmation-input',
    });

    act(() => {
      passwordInput.props.onChangeText('SecurePass123!');
      confirmInput.props.onChangeText('DELETE');
    });

    const deleteBtnEnabled = findButtonByLabel(root, 'Delete account');
    expect(deleteBtnEnabled.props.disabled).toBe(false);

    await act(async () => {
      await deleteBtnEnabled.props.onPress();
    });

    expect(mockDeleteAccount).toHaveBeenCalledWith({
      password: 'SecurePass123!',
      confirmation: 'DELETE',
    });
    expect(onClose).toHaveBeenCalled();
    expect(onDeleted).toHaveBeenCalled();
  });

  it('allows Google-linked accounts to confirm with DELETE without a password input', async () => {
    mockDeleteAccount.mockResolvedValue({ status: 'success' });
    mockAuthState = {
      user: {
        id: 99,
        email: 'google-rider@example.com',
        auth_provider: 'google',
      },
      deleteAccount: mockDeleteAccount,
    };

    let tree;
    act(() => {
      tree = renderer.create(
        <DeleteAccountModal visible onClose={jest.fn()} onDeleted={jest.fn()} />,
      );
    });

    const root = tree.root;
    const passwordInputs = root.findAllByProps({
      testID: 'delete-account-password-input',
    });
    expect(passwordInputs).toHaveLength(0);

    const confirmInput = root.findByProps({
      testID: 'delete-account-confirmation-input',
    });

    act(() => {
      confirmInput.props.onChangeText('DELETE');
    });

    const deleteBtn = findButtonByLabel(root, 'Delete account');
    expect(deleteBtn.props.disabled).toBe(false);

    await act(async () => {
      await deleteBtn.props.onPress();
    });

    expect(mockDeleteAccount).toHaveBeenCalledWith({
      password: null,
      confirmation: 'DELETE',
    });
  });

  it('displays server validation error when account deletion fails', async () => {
    mockDeleteAccount.mockRejectedValue({
      response: {
        data: {
          errors: {
            password: ['The password you entered is incorrect.'],
          },
        },
      },
    });

    let tree;
    act(() => {
      tree = renderer.create(
        <DeleteAccountModal visible onClose={jest.fn()} onDeleted={jest.fn()} />,
      );
    });

    const root = tree.root;
    act(() => {
      root
        .findByProps({ testID: 'delete-account-password-input' })
        .props.onChangeText('WrongPass!');
      root
        .findByProps({ testID: 'delete-account-confirmation-input' })
        .props.onChangeText('DELETE');
    });

    const deleteBtn = findButtonByLabel(root, 'Delete account');
    await act(async () => {
      await deleteBtn.props.onPress();
    });

    const errorNode = root
      .findAllByType(Text)
      .find(n => n.props.children === 'The password you entered is incorrect.');
    expect(errorNode).toBeTruthy();
  });
});
