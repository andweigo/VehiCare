import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { DeviceEventEmitter } from 'react-native';

import { useAuth } from './AuthContext';
import { useVehicle } from './VehicleContext';
import { useAIUsage } from './AIUsageContext';
import vehicleApi from '../api/vehicleApi';
import { getAiErrorMessage } from '../utils/aiErrorHelper';
import { isRequestCancelledError } from '../utils/networkError';
import {
  loadActiveChatSessions,
  saveActiveChatSessions,
} from '../services/storageService';

const ChatContext = createContext(null);

/*
|--------------------------------------------------------------------------
| HELPER: RESOLVE VEHICLE KEY
|--------------------------------------------------------------------------
*/
const getVehicleKey = (vehicleOrId) => {
  if (vehicleOrId !== null && vehicleOrId !== undefined && vehicleOrId !== '') {
    if (typeof vehicleOrId === 'object') {
      const id = vehicleOrId.id ?? vehicleOrId.vehicle_id;
      if (id !== null && id !== undefined && id !== '') {
        return String(id);
      }
      const parts = [
        vehicleOrId.vehicle_type?.name || vehicleOrId.vehicle_type || vehicleOrId.type,
        vehicleOrId.custom_brand || vehicleOrId.vehicle_brand?.name || vehicleOrId.vehicle_brand || vehicleOrId.brand || vehicleOrId.make,
        vehicleOrId.custom_model || vehicleOrId.vehicle_model?.name || vehicleOrId.vehicle_model || vehicleOrId.model,
        vehicleOrId.custom_year || vehicleOrId.vehicle_year?.year || vehicleOrId.vehicle_year || vehicleOrId.year,
      ]
        .filter(Boolean)
        .map(p => String(p).trim().toLowerCase());
      if (parts.length > 0) {
        return `guest_${parts.join('_')}`;
      }
      return 'default';
    }
    return String(vehicleOrId);
  }
  return 'default';
};

const getRequestKey = (sessionId, messageId) => `${sessionId}:${messageId}`;
const formDataRequestIds = new WeakMap();

const withRequestId = (payload) => {
  if (typeof FormData !== 'undefined' && payload instanceof FormData) {
    if (formDataRequestIds.has(payload)) return payload;
    const requestId = `diag_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
    payload.append('request_id', requestId);
    formDataRequestIds.set(payload, requestId);
    return payload;
  }
  return {
    ...payload,
    request_id: payload?.request_id || `diag_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`,
  };
};

export const ChatProvider = ({ children }) => {
  const { user, token, isAuthenticated, logoutSignal } = useAuth();
  const { usage: aiUsage } = useAIUsage();
  const { activeVehicle, pendingVehicle } = useVehicle();

  const userId = user?.id || user?.uid || null;

  // Resolve active vehicle & vehicle key based on auth status
  const resolvedVehicle = isAuthenticated ? activeVehicle : pendingVehicle;
  const rawVehicleId = resolvedVehicle?.id || resolvedVehicle?.vehicle_id || null;
  const vehicleKey = getVehicleKey(rawVehicleId || resolvedVehicle);
  const vehicleId = rawVehicleId || (vehicleKey !== 'default' ? vehicleKey : null);

  // States
  const [sessionsMap, setSessionsMap] = useState({});
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [requestStates, setRequestStates] = useState({});
  const [conversationUiState, setConversationUiState] = useState({});

  // Ref locks to prevent race conditions & duplicate session creations
  const sessionsMapRef = useRef(sessionsMap);
  sessionsMapRef.current = sessionsMap;

  const isCreatingSessionRef = useRef(false);
  const saveQueueRef = useRef(Promise.resolve());
  const prevVehicleKeyRef = useRef(vehicleKey);
  const prevUserIdRef = useRef(userId);
  const prevLogoutSignalRef = useRef(logoutSignal);
  const initialLoadDoneRef = useRef(false);
  const identityLoadPendingRef = useRef(false);
  const requestPayloadsRef = useRef(new Map());
  const inFlightRequestsRef = useRef(new Set());
  const abortControllersRef = useRef(new Map());
  const reopenedSessionIdRef = useRef(null);
  const identityEpochRef = useRef({ userId, logoutSignal, epoch: 0 });

  if (
    identityEpochRef.current.userId !== userId ||
    identityEpochRef.current.logoutSignal !== logoutSignal
  ) {
    identityEpochRef.current = {
      userId,
      logoutSignal,
      epoch: identityEpochRef.current.epoch + 1,
    };
  }

  /*
  |--------------------------------------------------------------------------
  | SYNC SESSION TO LARAVEL BACKEND
  |--------------------------------------------------------------------------
  */
  const syncSessionToServer = useCallback(async (session) => {
    if (
      !isAuthenticated ||
      !session ||
      !session.id ||
      identityEpochRef.current.userId !== userId ||
      String(session.userId ?? '') !== String(userId ?? '')
    ) return session;
    try {
      const rawSessionVehId = session.vehicleId || rawVehicleId;
      const numericVehicleId =
        rawSessionVehId !== null && rawSessionVehId !== undefined && !isNaN(Number(rawSessionVehId))
          ? Number(rawSessionVehId)
          : null;
      const payload = {
        id: session.id,
        vehicle_id: numericVehicleId,
        title: session.title === 'Ask VehiCare Chat' ? 'Ask Revy Chat' : (session.title || 'Ask Revy Chat'),
        type: session.type || 'general',
        status: session.status || 'active',
        messages: (session.messages || []).map(m => ({
          role: m.role || m.sender || 'user',
          sender: m.sender || m.role || 'user',
          text: m.text || m.message || '',
        })),
      };
      await vehicleApi.syncChatSession(payload, token);
    } catch (err) {
      console.warn('[ChatContext] Failed to sync session to server:', err?.message);
    }
    return session;
  }, [isAuthenticated, token, userId, rawVehicleId]);

  /*
  |--------------------------------------------------------------------------
  | PERSIST SESSIONS MAP TO STORAGE (SERIALIZED QUEUE) + SERVER SYNC
  |--------------------------------------------------------------------------
  */
  const persistSessionsMap = useCallback((nextMap, sessionToSync = null) => {
    const ownerEpoch = identityEpochRef.current.epoch;
    setSessionsMap(nextMap);
    sessionsMapRef.current = nextMap;

    saveQueueRef.current = saveQueueRef.current
      .then(async () => {
        await saveActiveChatSessions(userId, {
          activeVehicleKey: vehicleKey,
          sessions: nextMap,
        });

        // If authenticated, sync active session to Laravel
        if (isAuthenticated && identityEpochRef.current.epoch === ownerEpoch) {
          const session = sessionToSync || Object.values(nextMap).find(
            s => s && s.status === 'active' && getVehicleKey(s.vehicleId) === vehicleKey
          );
          const hasUserMessage = Boolean(
            session &&
              Array.isArray(session.messages) &&
              session.messages.some(m => {
                const role = String(m?.role || m?.sender || '').toLowerCase();
                if (role !== 'user') return false;
                const txt = String(m?.text || m?.message || '').trim();
                return Boolean(txt || m?.imageUri || m?.audioUri || m?.videoUri);
              }),
          );
          if (hasUserMessage) {
            await syncSessionToServer(session);
          }
        }
      })
      .catch((err) => {
        console.error('[ChatContext] Failed to persist chat sessions:', err);
      });
  }, [userId, vehicleKey, isAuthenticated, syncSessionToServer]);

  /*
  |--------------------------------------------------------------------------
  | CREATE NEW SESSION (VEHICLE-SPECIFIC & DUPLICATE-GUARDED)
  |--------------------------------------------------------------------------
  */
  const createNewSession = useCallback((targetVehicleId = null, initialMessages = []) => {
    if (isCreatingSessionRef.current) {
      return currentSessionId ? sessionsMapRef.current[currentSessionId] : null;
    }
    isCreatingSessionRef.current = true;

    try {
      const targetId = targetVehicleId !== null ? targetVehicleId : vehicleId;
      const targetKey = getVehicleKey(targetId);
      const newId = `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const nowIso = new Date().toISOString();

      const newSession = {
        id: newId,
        vehicleId: targetId,
        userId: userId,
        type: 'general',
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
        messages: initialMessages,
      };

      const currentMap = { ...sessionsMapRef.current };

      // Mark previous active sessions for target vehicle as completed in history
      Object.keys(currentMap).forEach(key => {
        const sess = currentMap[key];
        if (sess && getVehicleKey(sess.vehicleId) === targetKey && sess.status === 'active') {
          currentMap[key] = {
            ...sess,
            status: 'completed',
            updatedAt: nowIso,
          };
        }
      });

      currentMap[newId] = newSession;
      setCurrentSessionId(newId);
      persistSessionsMap(currentMap);
      return newSession;
    } finally {
      setTimeout(() => {
        isCreatingSessionRef.current = false;
      }, 300);
    }
  }, [vehicleId, userId, currentSessionId, persistSessionsMap]);

  /*
  |--------------------------------------------------------------------------
  | START FRESH AFTER APP START; REUSE IN-MEMORY SESSIONS DURING THE SESSION
  |--------------------------------------------------------------------------
  */
  const restoreOrCreateActiveSession = useCallback(async (forcedVehicleId = null, freshStart = false) => {
    const ownerEpoch = identityEpochRef.current.epoch;
    identityLoadPendingRef.current = true;
    setIsLoading(true);
    try {
      let existingMap = { ...sessionsMapRef.current };
      if (freshStart) {
        const storedData = await loadActiveChatSessions(userId);
        existingMap = {};
        if (storedData && typeof storedData === 'object' && storedData.sessions) {
          Object.keys(storedData.sessions).forEach(key => {
            const session = storedData.sessions[key];
            if (
              session &&
              (session.userId == null || String(session.userId) === String(userId ?? ''))
            ) {
              existingMap[key] = {
                ...session,
                userId: session.userId ?? userId,
              };
            }
          });
        }

        if (identityEpochRef.current.epoch !== ownerEpoch) return null;

        Object.keys(existingMap).forEach(key => {
          if (existingMap[key]?.status === 'active') {
            existingMap[key] = {
              ...existingMap[key],
              status: 'completed',
              updatedAt: new Date().toISOString(),
            };
          }
        });
      }

      const targetId = forcedVehicleId !== null ? forcedVehicleId : vehicleId;
      const targetKey = getVehicleKey(targetId);
      prevVehicleKeyRef.current = targetKey;

      // Preserve a session that was explicitly reopened from History while startup hydration was running
      if (reopenedSessionIdRef.current && sessionsMapRef.current[reopenedSessionIdRef.current]) {
        const reopened = sessionsMapRef.current[reopenedSessionIdRef.current];
        const mergedMap = { ...existingMap, [reopened.id]: reopened };
        setSessionsMap(mergedMap);
        sessionsMapRef.current = mergedMap;
        setCurrentSessionId(reopened.id);
        return reopened;
      }

      // Only reuse sessions already in memory; persisted active sessions are history on cold start.
      const existingActive = freshStart ? null : Object.values(existingMap).find(
        s => s && s.status === 'active' && getVehicleKey(s.vehicleId) === targetKey
      );

      if (existingActive) {
        setSessionsMap(existingMap);
        sessionsMapRef.current = existingMap;
        setCurrentSessionId(existingActive.id);
        return existingActive;
      }

      if (identityEpochRef.current.epoch !== ownerEpoch) return null;

      // No active session for this vehicle yet: create a fresh active session
      const nowIso = new Date().toISOString();
      const newId = `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const freshSession = {
        id: newId,
        vehicleId: targetId,
        userId: userId,
        type: 'general',
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
        messages: [],
      };

      const updatedMap = { ...existingMap, [newId]: freshSession };
      setSessionsMap(updatedMap);
      sessionsMapRef.current = updatedMap;
      setCurrentSessionId(newId);

      await saveActiveChatSessions(userId, {
        activeVehicleKey: targetKey,
        sessions: updatedMap,
      });

      return freshSession;
    } catch (error) {
      if (identityEpochRef.current.epoch !== ownerEpoch) return null;
      console.warn('[ChatContext] Error restoring/initializing chat session:', error);
      const newId = `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const fallbackSession = {
        id: newId,
        vehicleId: vehicleId,
        userId: userId,
        type: 'general',
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messages: [],
      };
      const fallbackMap = { ...sessionsMapRef.current, [newId]: fallbackSession };
      setSessionsMap(fallbackMap);
      sessionsMapRef.current = fallbackMap;
      setCurrentSessionId(newId);
      return fallbackSession;
    } finally {
      if (identityEpochRef.current.epoch === ownerEpoch) {
        identityLoadPendingRef.current = false;
        setIsLoading(false);
      }
    }
  }, [userId, vehicleId]);

  // Initial load on mount or when user identity changes (login/logout)
  useEffect(() => {
    const userChanged = prevUserIdRef.current !== userId;
    const logoutOccurred = prevLogoutSignalRef.current !== logoutSignal;
    prevUserIdRef.current = userId;
    prevLogoutSignalRef.current = logoutSignal;

    if (logoutOccurred) {
      setSessionsMap({});
      sessionsMapRef.current = {};
      setCurrentSessionId(null);
      setRequestStates({});
      setConversationUiState({});
      requestPayloadsRef.current.clear();
      identityLoadPendingRef.current = false;
      setIsLoading(false);
      initialLoadDoneRef.current = false;
      return;
    }

    if (!initialLoadDoneRef.current || userChanged) {
      initialLoadDoneRef.current = true;
      setRequestStates({});
      if (userChanged) setConversationUiState({});
      requestPayloadsRef.current.clear();
      restoreOrCreateActiveSession(null, true);
    }
  }, [restoreOrCreateActiveSession, logoutSignal, userId]);

  // Handle active vehicle switching: restore existing active session for new vehicle or create one
  useEffect(() => {
    if (isLoading || identityLoadPendingRef.current || !initialLoadDoneRef.current) return;

    if (prevVehicleKeyRef.current !== vehicleKey) {
      prevVehicleKeyRef.current = vehicleKey;

      const currentMap = sessionsMapRef.current || {};
      const existingActiveForNewVehicle = Object.values(currentMap).find(
        s => s && s.status === 'active' && getVehicleKey(s.vehicleId) === vehicleKey
      );

      if (existingActiveForNewVehicle) {
        setCurrentSessionId(existingActiveForNewVehicle.id);
      } else {
        restoreOrCreateActiveSession(vehicleId);
      }
    }
  }, [vehicleKey, vehicleId, isLoading, restoreOrCreateActiveSession]);

  /*
  |--------------------------------------------------------------------------
  | CURRENT SESSION COMPUTED STATE
  |--------------------------------------------------------------------------
  */
  const currentSession = useMemo(() => {
    const session = currentSessionId ? sessionsMap[currentSessionId] : null;
    if (!session || String(session.userId ?? '') !== String(userId ?? '')) return null;
    return session;
  }, [currentSessionId, sessionsMap, userId]);

  const messages = useMemo(() => {
    return currentSession?.messages || [];
  }, [currentSession]);

  /*
  |--------------------------------------------------------------------------
  | SAVE ACTIVE CHAT
  |--------------------------------------------------------------------------
  */
  const saveActiveChat = useCallback(async (sessionToSave) => {
    if (!sessionToSave || !sessionToSave.id) return;
    const currentMap = { ...sessionsMapRef.current, [sessionToSave.id]: sessionToSave };
    persistSessionsMap(currentMap);
  }, [persistSessionsMap]);

  /*
  |--------------------------------------------------------------------------
  | ADD MESSAGE TO CURRENT SESSION
  |--------------------------------------------------------------------------
  */
  const addMessage = useCallback((messageObj) => {
    if (!messageObj) return;

    const nowIso = new Date().toISOString();
    const timeStr = messageObj.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const normalizedMsg = {
      id: messageObj.id || `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      sender: messageObj.sender || messageObj.role || 'user',
      role: messageObj.role || messageObj.sender || 'user',
      message: messageObj.message || messageObj.text || '',
      text: messageObj.text || messageObj.message || '',
      createdAt: messageObj.createdAt || nowIso,
      time: timeStr,
      ...messageObj,
    };

    const currentMap = { ...sessionsMapRef.current };
    let activeSess = currentSessionId ? currentMap[currentSessionId] : null;
    if (activeSess && String(activeSess.userId ?? '') !== String(userId ?? '')) return;

    if (!activeSess || getVehicleKey(activeSess.vehicleId) !== vehicleKey) {
      const newId = `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      activeSess = {
        id: newId,
        vehicleId: vehicleId,
        userId: userId,
        type: 'general',
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
        messages: [],
      };
      currentMap[newId] = activeSess;
      setCurrentSessionId(newId);
    }

    const alreadyExists = activeSess.messages.some(m => m.id === normalizedMsg.id);
    const updatedMessages = alreadyExists
      ? activeSess.messages.map(m => (m.id === normalizedMsg.id ? { ...m, ...normalizedMsg } : m))
      : [...activeSess.messages, normalizedMsg];

    // Derive title from user's first prompt if title is default
    let sessionTitle = activeSess.title;
    if ((!sessionTitle || sessionTitle === 'Ask VehiCare Chat' || sessionTitle === 'Ask Revy Chat') && normalizedMsg.role === 'user' && normalizedMsg.text) {
      const promptText = normalizedMsg.text.trim();
      sessionTitle = promptText.length > 35 ? `${promptText.substring(0, 35)}...` : promptText;
    }

    const updatedSession = {
      ...activeSess,
      title: sessionTitle || 'Ask Revy Chat',
      messages: updatedMessages,
      updatedAt: nowIso,
    };

    currentMap[updatedSession.id] = updatedSession;
    persistSessionsMap(currentMap);
  }, [currentSessionId, vehicleKey, vehicleId, userId, persistSessionsMap]);

  const addMessageToSession = useCallback((sessionId, ownerUserId, messageObj) => {
    if (
      !sessionId ||
      !messageObj ||
      String(identityEpochRef.current.userId ?? '') !== String(ownerUserId ?? '')
    ) return false;

    const currentMap = { ...sessionsMapRef.current };
    const activeSess = currentMap[sessionId];
    if (
      !activeSess ||
      String(activeSess.userId ?? '') !== String(ownerUserId ?? '')
    ) return false;

    const nowIso = new Date().toISOString();
    const normalizedMsg = {
      id: messageObj.id || `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      sender: messageObj.sender || messageObj.role || 'user',
      role: messageObj.role || messageObj.sender || 'user',
      message: messageObj.message || messageObj.text || '',
      text: messageObj.text || messageObj.message || '',
      createdAt: messageObj.createdAt || nowIso,
      time: messageObj.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      ...messageObj,
    };

    const messages = activeSess.messages || [];
    const alreadyExists = messages.some(message => message.id === normalizedMsg.id);
    const updatedMessages = alreadyExists
      ? messages.map(message => (
        message.id === normalizedMsg.id ? { ...message, ...normalizedMsg } : message
      ))
      : [...messages, normalizedMsg];
    const updatedSession = {
      ...activeSess,
      messages: updatedMessages,
      updatedAt: nowIso,
    };

    currentMap[sessionId] = updatedSession;
    persistSessionsMap(currentMap, updatedSession);
    return true;
  }, [persistSessionsMap]);

  const removeMessageFromSession = useCallback((sessionId, ownerUserId, messageId) => {
    if (
      !sessionId ||
      !messageId ||
      String(identityEpochRef.current.userId ?? '') !== String(ownerUserId ?? '')
    ) return false;

    const currentMap = { ...sessionsMapRef.current };
    const session = currentMap[sessionId];
    if (!session || String(session.userId ?? '') !== String(ownerUserId ?? '')) return false;

    const updatedSession = {
      ...session,
      messages: (session.messages || []).filter(message => message.id !== messageId),
      updatedAt: new Date().toISOString(),
    };
    currentMap[sessionId] = updatedSession;
    persistSessionsMap(currentMap, updatedSession);
    return true;
  }, [persistSessionsMap]);

  const executeDiagnosticRequest = useCallback(async ({
    sessionId,
    ownerUserId,
    userMessageId,
    payload,
    formatResponse,
  }) => {
    const key = getRequestKey(sessionId, userMessageId);
    const ownerEpoch = identityEpochRef.current.epoch;
    const session = sessionsMapRef.current[sessionId];
    if (
      !session ||
      String(identityEpochRef.current.userId ?? '') !== String(ownerUserId ?? '') ||
      String(session.userId ?? '') !== String(ownerUserId ?? '')
    ) return { stale: true };

    if (inFlightRequestsRef.current.has(sessionId)) return { busy: true };
    inFlightRequestsRef.current.add(sessionId);

    const abortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    if (abortController) {
      abortControllersRef.current.set(sessionId, {
        controller: abortController,
        key,
        ownerUserId,
        userMessageId,
      });
    }

    try {
      const requestPayload = withRequestId(payload);
      requestPayloadsRef.current.set(key, { payload: requestPayload, ownerUserId, sessionId });
      setRequestStates(previous => ({
        ...previous,
        [key]: { status: 'pending', sessionId, userMessageId },
      }));
      removeMessageFromSession(sessionId, ownerUserId, `assistant-err-${userMessageId}`);
      removeMessageFromSession(sessionId, ownerUserId, `assistant-stopped-${userMessageId}`);

      let data;
      try {
        data = await vehicleApi.submitDiagnostic(
          requestPayload,
          token,
          abortController ? { signal: abortController.signal } : {},
        );
      } catch (error) {
        if (isRequestCancelledError(error) || abortController?.signal?.aborted) {
          setRequestStates(previous => {
            const next = { ...previous };
            next[key] = {
              status: 'failed',
              sessionId,
              userMessageId,
              error: 'Response stopped.',
              retryable: true,
              cancelled: true,
            };
            return next;
          });
          return { cancelled: true };
        }
        if (
          identityEpochRef.current.epoch !== ownerEpoch ||
          String(identityEpochRef.current.userId ?? '') !== String(ownerUserId ?? '')
        ) {
          setRequestStates(previous => {
            const next = { ...previous };
            delete next[key];
            return next;
          });
          requestPayloadsRef.current.delete(key);
          return { stale: true };
        }

        const inputType = requestPayload?.input_type
          || requestPayload?.diagnosis?.input_type
          || (requestPayload?.video ? 'video' : requestPayload?.image ? 'image' : requestPayload?.audio ? 'voice' : 'text');
        const plan = !isAuthenticated
          ? 'guest'
          : user?.subscription_plan === 'premium' || user?.is_premium
          ? 'premium'
          : 'free';
        const errorDetails = getAiErrorMessage({ error, inputType, plan, media: aiUsage?.media });
        const errorText = errorDetails.message;
        const isRetryable = errorDetails.retryable;

        const savedError = addMessageToSession(sessionId, ownerUserId, {
          id: `assistant-err-${userMessageId}`,
          role: 'assistant',
          sender: 'assistant',
          text: errorText,
          message: errorText,
          requestErrorFor: userMessageId,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });
        setRequestStates(previous => ({
          ...previous,
          [key]: {
            status: savedError ? 'failed' : 'stale',
            sessionId,
            userMessageId,
            error: savedError ? errorText : undefined,
            retryable: savedError && isRetryable,
          },
        }));
        if (!savedError) requestPayloadsRef.current.delete(key);
        return { error };
      }

      if (abortController?.signal?.aborted) {
        return { cancelled: true };
      }

      if (
        identityEpochRef.current.epoch !== ownerEpoch ||
        String(identityEpochRef.current.userId ?? '') !== String(ownerUserId ?? '')
      ) return { stale: true };

      let text = formatResponse(data);
      if (data?.media_notice) {
        text = `⚠️ Note: ${data.media_notice}\n\n${text}`;
      }
      const assistantMessage = {
        id: `assistant-${userMessageId}`,
        role: 'assistant',
        sender: 'assistant',
        text,
        message: text,
        diagnosisData: (data?.type === 'diagnostic' || data?.type === 'action_proposal' || data?.upgrade_required || data?.status === 'needs_clarification'
          || (data?.clarification_questions && data.clarification_questions.length > 0)
          || (Array.isArray(data?.suggested_actions) && data.suggested_actions.length > 0)) ? data : null,
        suggestedActions: Array.isArray(data?.suggested_actions) ? data.suggested_actions : [],
        clarificationQuestions: data?.clarification_questions || data?.clarificationQuestions || [],
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      if (!addMessageToSession(sessionId, ownerUserId, assistantMessage)) {
        setRequestStates(previous => ({
          ...previous,
          [key]: { status: 'stale', sessionId, userMessageId },
        }));
        requestPayloadsRef.current.delete(key);
        return { stale: true };
      }
      setRequestStates(previous => ({
        ...previous,
        [key]: { status: 'succeeded', sessionId, userMessageId },
      }));
      requestPayloadsRef.current.delete(key);
      DeviceEventEmitter.emit('vehicleHealthChanged');
      DeviceEventEmitter.emit('notificationReadStateChanged');
      return { data };
    } catch (error) {
      if (
        identityEpochRef.current.epoch !== ownerEpoch ||
        String(identityEpochRef.current.userId ?? '') !== String(ownerUserId ?? '')
      ) {
        setRequestStates(previous => {
          const next = { ...previous };
          delete next[key];
          return next;
        });
        requestPayloadsRef.current.delete(key);
        return { stale: true };
      }

      addMessageToSession(sessionId, ownerUserId, {
        id: `assistant-err-${userMessageId}`,
        role: 'assistant',
        sender: 'assistant',
        text: 'The diagnostic response was received but could not be displayed. Please review your diagnostic history.',
        message: 'The diagnostic response was received but could not be displayed. Please review your diagnostic history.',
        requestErrorFor: userMessageId,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
      setRequestStates(previous => ({
        ...previous,
        [key]: {
          status: 'failed',
          sessionId,
          userMessageId,
          error: 'The diagnostic response was received but could not be displayed. Please review your diagnostic history.',
          retryable: false,
        },
      }));
      requestPayloadsRef.current.delete(key);
      console.warn('[ChatContext] Failed to format diagnostic response:', error?.message);
      return { processingError: error };
    } finally {
      if (abortControllersRef.current.get(sessionId)?.controller === abortController) {
        abortControllersRef.current.delete(sessionId);
      }
      inFlightRequestsRef.current.delete(sessionId);
    }
  }, [addMessageToSession, removeMessageFromSession, token, isAuthenticated, user?.subscription_plan, user?.is_premium, aiUsage?.media]);

  const cancelDiagnosticRequest = useCallback((sessionId) => {
    const targetSessionId = sessionId || currentSessionId;
    if (!targetSessionId) return false;

    const active = abortControllersRef.current.get(targetSessionId);
    if (active) {
      try {
        active.controller.abort();
      } catch {
        // ignore abort errors
      }
      abortControllersRef.current.delete(targetSessionId);
      inFlightRequestsRef.current.delete(targetSessionId);
      addMessageToSession(targetSessionId, active.ownerUserId, {
        id: `assistant-stopped-${active.userMessageId}`,
        role: 'assistant',
        sender: 'assistant',
        text: 'Stopped generating response. You can edit your message or tap Try Again anytime.',
        message: 'Stopped generating response. You can edit your message or tap Try Again anytime.',
        requestErrorFor: active.userMessageId,
        isStoppedNote: true,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
      setRequestStates(previous => ({
        ...previous,
        [active.key]: {
          status: 'failed',
          sessionId: targetSessionId,
          userMessageId: active.userMessageId,
          error: 'Response stopped.',
          retryable: true,
          cancelled: true,
        },
      }));
      return true;
    }

    inFlightRequestsRef.current.delete(targetSessionId);
    setRequestStates(previous => {
      const next = { ...previous };
      Object.keys(next).forEach(k => {
        if (next[k]?.sessionId === targetSessionId && next[k]?.status === 'pending') {
          next[k] = { ...next[k], status: 'failed', retryable: true, cancelled: true };
        }
      });
      return next;
    });
    return true;
  }, [currentSessionId, addMessageToSession]);

  const retryDiagnosticRequest = useCallback(async ({
    sessionId,
    ownerUserId,
    userMessageId,
    formatResponse,
  }) => {
    const key = getRequestKey(sessionId, userMessageId);
    const request = requestPayloadsRef.current.get(key);
    const status = requestStates[key];
    if (
      !request ||
      !status ||
      status.status !== 'failed' ||
      !status.retryable ||
      String(request.ownerUserId ?? '') !== String(ownerUserId ?? '')
    ) return { stale: true };

    return executeDiagnosticRequest({
      sessionId,
      ownerUserId,
      userMessageId,
      payload: request.payload,
      formatResponse,
    });
  }, [executeDiagnosticRequest, requestStates]);

  const updateConversationUiState = useCallback((sessionId, updates) => {
    if (!sessionId) return;
    const session = sessionsMapRef.current[sessionId];
    if (
      !session ||
      String(session.userId ?? '') !== String(identityEpochRef.current.userId ?? '')
    ) return;
    setConversationUiState(previous => {
      const current = previous[sessionId] || {};
      const updated = typeof updates === 'function'
        ? updates(current)
        : { ...current, ...updates };
      return { ...previous, [sessionId]: updated };
    });
  }, []);

  /*
  |--------------------------------------------------------------------------
  | UPDATE MESSAGE IN CURRENT SESSION
  |--------------------------------------------------------------------------
  */
  const updateMessage = useCallback((messageId, updates) => {
    if (!messageId || !updates) return;

    const currentMap = { ...sessionsMapRef.current };
    let activeSess = currentSession;
    if (!activeSess) return;

    const updatedMessages = activeSess.messages.map(m =>
      m.id === messageId ? { ...m, ...updates } : m
    );

    const updatedSession = {
      ...activeSess,
      messages: updatedMessages,
      updatedAt: new Date().toISOString(),
    };

    currentMap[updatedSession.id] = updatedSession;
    persistSessionsMap(currentMap);
  }, [currentSession, persistSessionsMap]);

  const removeMessage = useCallback((messageId) => {
    if (!messageId) return;

    const currentMap = { ...sessionsMapRef.current };
    let activeSess = currentSession;
    if (!activeSess) return;

    const updatedMessages = activeSess.messages.filter(m => m.id !== messageId);
    const updatedSession = {
      ...activeSess,
      messages: updatedMessages,
      updatedAt: new Date().toISOString(),
    };

    currentMap[updatedSession.id] = updatedSession;
    persistSessionsMap(currentMap);
  }, [currentSession, persistSessionsMap]);

  /*
  |--------------------------------------------------------------------------
  | CLEAR / COMPLETE ACTIVE CHAT
  |--------------------------------------------------------------------------
  */
  const clearActiveChat = useCallback(() => {
    if (!currentSession) return;
    const currentMap = { ...sessionsMapRef.current };
    delete currentMap[currentSession.id];
    setConversationUiState(previous => {
      const updated = { ...previous };
      delete updated[currentSession.id];
      return updated;
    });
    setCurrentSessionId(null);
    persistSessionsMap(currentMap);
  }, [currentSession, persistSessionsMap]);

  const completeCurrentSession = useCallback(() => {
    if (!currentSession) return;
    const currentMap = { ...sessionsMapRef.current };
    currentMap[currentSession.id] = {
      ...currentSession,
      status: 'completed',
      updatedAt: new Date().toISOString(),
    };
    setCurrentSessionId(null);
    persistSessionsMap(currentMap);
  }, [currentSession, persistSessionsMap]);

  /*
  |--------------------------------------------------------------------------
  | FETCH CHAT HISTORY & REOPEN SESSION FROM LARAVEL
  |--------------------------------------------------------------------------
  */
  // Leaving a chat reopened from History returns Revy to the chat that was active before it.
  const leaveReopenedSession = useCallback(() => {
    if (!reopenedSessionIdRef.current) return null;
    reopenedSessionIdRef.current = null;
    return restoreOrCreateActiveSession(null, false);
  }, [restoreOrCreateActiveSession]);

  const fetchChatHistory = useCallback(async () => {
    if (!isAuthenticated) return [];
    return await vehicleApi.getChatSessions();
  }, [isAuthenticated]);

  const fetchChatSession = useCallback(async (sessionId, fallbackSession = null) => {
    const rawTargetId =
      sessionId ||
      fallbackSession?.session_id ||
      fallbackSession?.raw_id ||
      fallbackSession?.id;
    if (!rawTargetId) return null;
    const cleanId = String(rawTargetId).replace(/^(chat:|diag-remote:|diagnosis:)/, '');
    const ownerUserId = userId;
    const ownerEpoch = identityEpochRef.current.epoch;

    const formatTimeLabel = ts => {
      if (!ts) return '';
      const d = new Date(ts);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    const normalizeMessagesList = (rawMessages = [], idPrefix = cleanId) =>
      rawMessages.map((m, idx) => {
        const rawRole = String(m?.role || m?.sender || 'user').toLowerCase();
        const role = rawRole === 'ai' ? 'assistant' : rawRole;
        const meta = m?.metadata && typeof m.metadata === 'object' ? m.metadata : {};
        const content = m?.text || m?.message || m?.content || '';
        return {
          ...m,
          id: String(m?.id || `${idPrefix}-msg-${idx}`),
          sender: role,
          role,
          message: content,
          text: content,
          diagnosisData: m?.diagnosisData || meta.diagnosisData || meta.diagnosis_data || null,
          suggestedActions: m?.suggestedActions || meta.suggestedActions || meta.suggested_actions || [],
          imageUri: m?.imageUri || meta.imageUri || m?.image_url || null,
          createdAt: m?.createdAt || m?.created_at || null,
          time: m?.time || formatTimeLabel(m?.createdAt || m?.created_at),
        };
      });

    const activateSession = (formatted) => {
      const updatedMap = { ...sessionsMapRef.current, [formatted.id]: formatted };
      setSessionsMap(updatedMap);
      sessionsMapRef.current = updatedMap;
      reopenedSessionIdRef.current = formatted.id;
      setCurrentSessionId(formatted.id);
      return formatted;
    };

    // 1. Check local in-memory map and AsyncStorage backup
    let currentMap = { ...sessionsMapRef.current };
    let localMatch =
      currentMap[cleanId] ||
      Object.values(currentMap).find(
        s => s && (String(s.id) === cleanId || String(s.serverId || '') === cleanId),
      );

    if (!localMatch) {
      try {
        const stored = await loadActiveChatSessions(ownerUserId);
        if (stored && typeof stored === 'object' && stored.sessions) {
          localMatch =
            stored.sessions[cleanId] ||
            Object.values(stored.sessions).find(
              s => s && (String(s.id) === cleanId || String(s.serverId || '') === cleanId),
            );
          if (localMatch) {
            currentMap = { ...currentMap, [localMatch.id]: localMatch };
          }
        }
      } catch {
        // ignore storage read errors
      }
    }

    const fallbackMessages = Array.isArray(fallbackSession?.messages)
      ? fallbackSession.messages
      : [];
    const localMessages =
      localMatch &&
      Array.isArray(localMatch.messages) &&
      (localMatch.userId == null || String(localMatch.userId) === String(ownerUserId ?? ''))
        ? localMatch.messages
        : [];

    // 2. If local storage or the passed HistoryScreen item already has the messages,
    // activate immediately (preferring whichever copy has more messages)
    if (localMessages.length > 0 || fallbackMessages.length > 0) {
      const useFallback = fallbackMessages.length > localMessages.length;
      const source = useFallback ? fallbackSession : localMatch;
      const sourceMessages = useFallback ? fallbackMessages : localMessages;
      const resolvedId = String(
        source?.session_id || source?.raw_id || source?.id || cleanId,
      ).replace(/^(chat:|diag-remote:|diagnosis:)/, '');

      const hydrated = {
        ...(localMatch || {}),
        id: resolvedId,
        serverId: source?.serverId || source?.session_id || resolvedId,
        userId: ownerUserId,
        vehicleId:
          source?.vehicleId ??
          source?.vehicle_id ??
          source?.vehicle?.id ??
          localMatch?.vehicleId ??
          null,
        vehicleName:
          source?.vehicleName || source?.vehicle?.name || localMatch?.vehicleName || null,
        title: source?.title || localMatch?.title || 'Revy Consultation',
        type: source?.type || localMatch?.type || 'general',
        status: source?.status || localMatch?.status || 'completed',
        createdAt: source?.createdAt || source?.created_at || localMatch?.createdAt || null,
        updatedAt: source?.updatedAt || source?.updated_at || localMatch?.updatedAt || null,
        messages: normalizeMessagesList(sourceMessages, `hist-${resolvedId}`),
      };

      return activateSession(hydrated);
    }

    // 3. Otherwise fetch full conversation from Laravel
    if (isAuthenticated) {
      try {
        let serverSession = await vehicleApi.getChatSessionById(cleanId);

        // Fallback to /chat-sessions index if single-session lookup returned 404/null
        if (!serverSession || !serverSession.id) {
          const allServerSessions = await vehicleApi.getChatSessions();
          if (Array.isArray(allServerSessions)) {
            serverSession =
              allServerSessions.find(s => s && String(s.id) === cleanId) || null;
          }
        }

        if (
          identityEpochRef.current.epoch !== ownerEpoch ||
          String(identityEpochRef.current.userId ?? '') !== String(ownerUserId ?? '')
        ) return null;

        if (serverSession && serverSession.id) {
          const rawMessages = Array.isArray(serverSession.messages) ? serverSession.messages : [];
          const formattedSession = {
            id: String(serverSession.id),
            serverId: serverSession.id,
            userId: ownerUserId,
            vehicleId: serverSession.vehicle?.id || serverSession.vehicle_id || null,
            vehicleName: serverSession.vehicle?.name || null,
            title: serverSession.title || 'Revy Consultation',
            type: serverSession.type || 'general',
            status: serverSession.status || 'completed',
            createdAt: serverSession.created_at,
            updatedAt: serverSession.updated_at,
            messages: normalizeMessagesList(rawMessages, `srv-${serverSession.id}`),
          };

          return activateSession(formattedSession);
        }
      } catch (err) {
        console.warn('[ChatContext] Failed to fetch session by ID:', err?.message);
      }
    }

    return null;
  }, [isAuthenticated, userId]);

  const completeSession = useCallback(async (sessionId) => {
    if (!sessionId) return true;
    const cleanId = String(sessionId).replace(/^chat:/, '');
    if (isAuthenticated) {
      try {
        await vehicleApi.completeChatSession(cleanId);
      } catch (err) {
        console.warn('[ChatContext] Failed to mark session completed on server:', err?.message);
      }
    }
    return true;
  }, [isAuthenticated]);

  return (
    <ChatContext.Provider
      value={{
        currentSession,
        messages,
        currentSessionId: currentSession?.id || null,
        isLoading,
        loadActiveChat: restoreOrCreateActiveSession,
        initializeFreshChatSession: restoreOrCreateActiveSession,
        restoreOrCreateActiveSession,
        saveActiveChat,
        createNewSession,
        addMessage,
        addMessageToSession,
        removeMessageFromSession,
        updateMessage,
        removeMessage,
        requestStates,
        conversationUiState,
        updateConversationUiState,
        submitDiagnosticRequest: executeDiagnosticRequest,
        cancelDiagnosticRequest,
        retryDiagnosticRequest,
        clearActiveChat,
        completeCurrentSession,
        syncSessionToServer,
        fetchChatHistory,
        fetchChatSession,
        leaveReopenedSession,
        completeSession,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};

export default ChatContext;
