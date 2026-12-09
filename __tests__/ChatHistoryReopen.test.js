import React from 'react';
import renderer, { act } from 'react-test-renderer';

jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 7, name: 'Test User' },
    token: 'test-token',
    isAuthenticated: true,
    logoutSignal: 0,
  }),
}));

jest.mock('../src/context/VehicleContext', () => ({
  useVehicle: () => ({
    activeVehicle: { id: 12, name: 'Toyota Vios 2022' },
    pendingVehicle: null,
  }),
}));

jest.mock('../src/services/storageService', () => ({
  loadActiveChatSessions: jest.fn().mockResolvedValue(null),
  saveActiveChatSessions: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../src/api/vehicleApi', () => ({
  __esModule: true,
  default: {
    getChatSessionById: jest.fn().mockResolvedValue(null),
    getChatSessions: jest.fn().mockResolvedValue([
      {
        id: 'session_server_999',
        title: 'Engine knocking sound',
        type: 'diagnosis',
        status: 'completed',
        vehicle: { id: 12, name: 'Toyota Vios 2022' },
        created_at: '2026-12-08T10:00:00Z',
        updated_at: '2026-12-08T10:05:00Z',
        messages: [
          { id: 1, role: 'user', sender: 'user', text: 'My engine is knocking' },
          { id: 2, role: 'assistant', sender: 'assistant', text: 'Let us inspect your engine.' },
        ],
      },
    ]),
    syncChatSession: jest.fn().mockResolvedValue(null),
    completeChatSession: jest.fn().mockResolvedValue(null),
  },
}));

import { ChatProvider, useChat } from '../src/context/ChatContext';
import vehicleApi from '../src/api/vehicleApi';

describe('ChatContext fetchChatSession history reopening', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('hydrates immediately from fallback HistoryScreen session payload', async () => {
    let chatCtx;
    const Harness = () => {
      chatCtx = useChat();
      return null;
    };

    let tree;
    await act(async () => {
      tree = renderer.create(
        <ChatProvider>
          <Harness />
        </ChatProvider>,
      );
    });

    await act(async () => {
      await chatCtx.fetchChatSession('session_history_123', {
        id: 'chat:session_history_123',
        session_id: 'session_history_123',
        title: 'Brake squeaking',
        messages: [
          { id: 'm1', role: 'user', text: 'My brakes squeak when stopping' },
          { id: 'm2', role: 'assistant', text: 'Likely worn brake pads.' },
        ],
      });
    });

    expect(chatCtx.currentSessionId).toBe('session_history_123');
    expect(chatCtx.messages).toHaveLength(2);
    expect(chatCtx.messages[0].text).toBe('My brakes squeak when stopping');
    expect(chatCtx.messages[1].text).toBe('Likely worn brake pads.');

    act(() => {
      tree.unmount();
    });
  });

  it('falls back to getChatSessions list when getChatSessionById returns null', async () => {
    let chatCtx;
    const Harness = () => {
      chatCtx = useChat();
      return null;
    };

    let tree;
    await act(async () => {
      tree = renderer.create(
        <ChatProvider>
          <Harness />
        </ChatProvider>,
      );
    });

    await act(async () => {
      await chatCtx.fetchChatSession('chat:session_server_999');
    });

    expect(vehicleApi.getChatSessionById).toHaveBeenCalledWith('session_server_999');
    expect(vehicleApi.getChatSessions).toHaveBeenCalledTimes(1);
    expect(chatCtx.currentSessionId).toBe('session_server_999');
    expect(chatCtx.messages).toHaveLength(2);
    expect(chatCtx.messages[0].text).toBe('My engine is knocking');

    act(() => {
      tree.unmount();
    });
  });
});
