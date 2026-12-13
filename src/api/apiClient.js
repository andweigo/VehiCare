
import axios from 'axios';
import { getGuestUuid, getToken } from '../services/storageService';
import {
  getFriendlyNetworkMessage,
  hasInternetConnection,
  isOfflineOrNetworkError,
  isRequestCancelledError,
  setGlobalOfflineState,
} from '../utils/networkError';

// Request/response tracing is useful in development only; release builds stay quiet.
const devLog = __DEV__ ? console.info : () => {};

const getApiBaseUrl = () =>
  'https://vehicare-backend-n3v4.onrender.com/api';

const apiBaseUrl = getApiBaseUrl();

devLog('[apiClient] ========================================');
devLog('[apiClient] Cloud API baseURL:', apiBaseUrl);
devLog('[apiClient] ========================================');

const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 60000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

let unauthorizedHandler = null;
let isHandlingUnauthorized = false;

/*
 * Session epoch: bumped whenever the authenticated session is cleared or
 * replaced (logout, 401, account switch). Every request is stamped with the
 * epoch it started in; authenticated responses that arrive after the epoch
 * changed are rejected so they can never repopulate state for a new session.
 */
let sessionEpoch = 0;

export const getSessionEpoch = () => sessionEpoch;

export const bumpSessionEpoch = () => {
  sessionEpoch += 1;
  return sessionEpoch;
};

export const isSessionChangedError = error =>
  Boolean(error && error.code === 'SESSION_CHANGED');

const createSessionChangedError = config => {
  const error = new Error('Request cancelled because the session changed.');
  error.code = 'SESSION_CHANGED';
  error.config = config;
  error.isCancel = true;
  return error;
};

export const setUnauthorizedHandler = handler => {
  unauthorizedHandler = handler;
};

export const clearUnauthorizedHandler = () => {
  unauthorizedHandler = null;
};

export const setAuthToken = token => {
  const normalizedToken = token && String(token).trim() ? token : null;

  if (normalizedToken) {
    apiClient.defaults.headers.common.Authorization =
      `Bearer ${normalizedToken}`;
  } else {
    delete apiClient.defaults.headers.common.Authorization;
  }
};

apiClient.interceptors.request.use(
  async config => {
    config.baseURL = getApiBaseUrl();

    const hasAuthTokenSnapshot = Object.prototype.hasOwnProperty.call(
      config,
      'authTokenSnapshot',
    );

    const token = hasAuthTokenSnapshot
      ? config.authTokenSnapshot
      : await getToken();

    if (hasAuthTokenSnapshot) {
      delete config.authTokenSnapshot;
    }

    const guestUuid = await getGuestUuid();
    const hasToken = Boolean(token && String(token).trim());

    const isFormData =
      (typeof FormData !== 'undefined' && config.data instanceof FormData) ||
      (config.data && typeof config.data === 'object' && Array.isArray(config.data._parts));

    config.headers = {
      ...(config.headers || {}),
      'X-Guest-UUID': guestUuid,
    };

    if (isFormData && config.headers) {
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
    }

    if (hasToken) {
      if (!hasAuthTokenSnapshot) {
        setAuthToken(token);
      }
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      if (hasAuthTokenSnapshot) {
        delete config.headers.Authorization;
      } else {
        setAuthToken(null);
      }
    }

    config.sessionEpoch = sessionEpoch;
    config.sessionWasAuthenticated = hasToken;

    const baseURL = config?.baseURL || apiBaseUrl;
    const requestPath = config?.url || '';
    const fullURL = `${baseURL}${requestPath}`;

    devLog('[apiClient] Preparing request', {
      method: config?.method?.toUpperCase() || 'GET',
      baseURL,
      url: requestPath,
      fullURL,
      hasAuthToken: hasToken,
      authHeaderPresent: hasToken,
      hasGuestUuid: Boolean(guestUuid),
    });

    return config;
  },
  error => {
    console.error('[apiClient] Request configuration error:', error);
    return Promise.reject(error);
  },
);

apiClient.interceptors.response.use(
  response => {
    if (!response) {
      throw new Error('No response from server');
    }

    if (
      response.config?.sessionWasAuthenticated &&
      response.config.sessionEpoch !== sessionEpoch
    ) {
      return Promise.reject(createSessionChangedError(response.config));
    }

    const baseURL = response?.config?.baseURL || apiBaseUrl;
    const requestPath = response?.config?.url || '';
    const fullURL = `${baseURL}${requestPath}`;

    devLog('[apiClient] Response received', {
      status: response.status,
      method: response?.config?.method?.toUpperCase() || 'GET',
      fullURL,
    });

    setGlobalOfflineState(false);

    return response;
  },
  error => {
    if (isSessionChangedError(error) || isRequestCancelledError(error)) {
      return Promise.reject(error);
    }

    if (
      error?.config?.sessionWasAuthenticated &&
      error.config.sessionEpoch !== sessionEpoch
    ) {
      // Stale error from a previous session: never trigger the 401 handler
      // (it would sign out the *new* session) and never surface to the UI.
      return Promise.reject(createSessionChangedError(error.config));
    }

    const message = error?.message || String(error);
    const status = error?.response?.status;
    const responseData = error?.response?.data;

    const baseURL = error?.config?.baseURL || apiBaseUrl;
    const requestPath = error?.config?.url || '';
    const fullURL = `${baseURL}${requestPath}`;

    const isValidationError = status === 422;
    const isUnauthenticated = status === 401;
    const isNetworkError =
      error?.code === 'ERR_NETWORK' ||
      error?.code === 'ECONNABORTED' ||
      !error?.response;

    if (isUnauthenticated) {
      devLog('[apiClient] Unauthenticated request:', {
        method: error?.config?.method?.toUpperCase() || 'GET',
        fullURL,
        status,
      });

      const normalizedPath = String(requestPath).toLowerCase();
      const isAuthAttempt =
        normalizedPath.includes('/login') ||
        normalizedPath.includes('/logout') ||
        normalizedPath.includes('/register') ||
        normalizedPath.includes('/forgot-password') ||
        normalizedPath.includes('/reset-password') ||
        normalizedPath.includes('/otp');

      const reqAuthHeader = error?.config?.headers?.Authorization || error?.config?.headers?.authorization;
      const hadAuthToken = Boolean(
        reqAuthHeader &&
        String(reqAuthHeader).trim().startsWith('Bearer ') &&
        !String(reqAuthHeader).trim().endsWith('null') &&
        !String(reqAuthHeader).trim().endsWith('undefined')
      );

      if (
        !isAuthAttempt &&
        hadAuthToken &&
        typeof unauthorizedHandler === 'function' &&
        !isHandlingUnauthorized
      ) {
        isHandlingUnauthorized = true;

        try {
          unauthorizedHandler(error);
        } finally {
          setTimeout(() => {
            isHandlingUnauthorized = false;
          }, 3000);
        }
      }
    } else if (isNetworkError || isOfflineOrNetworkError(error)) {
      return hasInternetConnection().then(online => {
        error.isOffline = !online;
        error.serverUnreachable = online;
        error.userMessage = getFriendlyNetworkMessage(error);
        if (!online) setGlobalOfflineState(true);
        console.warn('[apiClient] Network / Connection unavailable:', {
          method: error?.config?.method?.toUpperCase() || 'GET',
          fullURL,
          code: error?.code || 'ERR_NETWORK',
          internetReachable: online,
          message,
        });
        return Promise.reject(error);
      });
    } else if (
      status === 403 &&
      (responseData?.reason === 'ai_limit_reached' ||
        responseData?.error === 'ai_limit_reached')
    ) {
      devLog('[apiClient] AI Consultation Quota Limit reached (403):', {
        status,
        plan: responseData?.plan,
        limit: responseData?.limit,
        used: responseData?.used,
        remaining: responseData?.remaining,
      });
    } else if (status === 404) {
      // 404 Not Found is expected during account/resource lookups (e.g. forgot password, user check)
      devLog('[apiClient] Resource not found (404):', {
        method: error?.config?.method?.toUpperCase() || 'GET',
        url: requestPath,
        fullURL,
        message: responseData?.message || message,
      });
    } else if (status === 400 || isValidationError) {
      // 400 Bad Request or 422 Validation (e.g. OTP cooldown, duplicate account, invalid format)
      // These are expected business validation responses handled by UI toasts/alerts
      devLog(`[apiClient] Request rejected (${status}):`, {
        method: error?.config?.method?.toUpperCase() || 'GET',
        url: requestPath,
        fullURL,
        message: responseData?.message || message,
        cooldown_seconds: responseData?.cooldown_seconds,
      });
    } else if (status >= 400 && status < 500) {
      // Other 4xx client errors
      devLog(`[apiClient] Client error (${status}):`, {
        method: error?.config?.method?.toUpperCase() || 'GET',
        url: requestPath,
        fullURL,
        message: responseData?.message || message,
      });
    } else {
      // 5xx Server errors or unhandled system failures
      console.error('[apiClient] API Client Error:', message);

      console.error('[apiClient] Request details:', {
        method: error?.config?.method?.toUpperCase() || 'GET',
        baseURL,
        url: requestPath,
        fullURL,
        status,
      });

      if (responseData) {
        console.error(
          '[apiClient] API Response:',
          JSON.stringify(responseData, null, 2),
        );
      }

      if (error?.code) {
        console.error('[apiClient] Error Code:', error.code);
      }
    }

    return Promise.reject(error);
  },
);

export default apiClient;
