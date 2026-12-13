/**
 * networkError.js
 * Centralized offline / network error detection, friendly messaging, and
 * lightweight global connectivity listener bus (zero native module dependencies).
 */

const connectivityListeners = new Set();
let lastKnownOffline = false;

export const isRequestCancelledError = error => {
  if (!error) return false;
  return Boolean(
    error.code === 'ERR_CANCELED' ||
    error.code === 'REQUEST_CANCELLED' ||
    error.name === 'CanceledError' ||
    error.name === 'AbortError' ||
    error.__CANCEL__ ||
    error.isUserCancelled,
  );
};

export const isOfflineOrNetworkError = error => {
  if (!error || isRequestCancelledError(error)) return false;
  if (error.isOffline === true) return true;
  if (error.code === 'SESSION_CHANGED') return false;

  const code = String(error.code || '').toUpperCase();
  const message = String(error.message || '').toLowerCase();
  const hasServerResponse = Boolean(error.response && error.response.status);

  if (
    code === 'ERR_NETWORK' ||
    code === 'ECONNABORTED' ||
    code === 'ETIMEDOUT' ||
    code === 'ENOTFOUND' ||
    code === 'ECONNREFUSED'
  ) {
    return true;
  }

  if (!hasServerResponse) {
    if (
      message.includes('network error') ||
      message.includes('failed to fetch') ||
      message.includes('internet') ||
      message.includes('offline') ||
      message.includes('timeout') ||
      message.includes('socket') ||
      message.includes('unable to resolve host') ||
      Boolean(error.request)
    ) {
      return true;
    }
  }

  return false;
};

// A slow or waking backend (e.g. a Render cold start) must not be reported as "you are offline",
// so a failed API call first checks whether the internet itself is reachable.
export const hasInternetConnection = async (timeoutMs = 4000) => {
  if (typeof fetch !== 'function') return false;
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    await fetch('https://clients3.google.com/generate_204', {
      method: 'GET',
      cache: 'no-store',
      signal: controller?.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export const getFriendlyNetworkMessage = (error, language = 'en') => {
  const isTagalog = String(language || 'en').toLowerCase().startsWith('fil');
  const code = String(error?.code || '').toUpperCase();
  const msg = String(error?.message || '').toLowerCase();

  if (error?.serverUnreachable) {
    return isTagalog
      ? 'Medyo matagal sumagot ang VehiCare server (maaaring nagsisimula pa ito). Pakisubukan muli sa ilang sandali.'
      : 'The VehiCare server is taking longer than usual to respond (it may be starting up). Please try again in a moment.';
  }

  if (code === 'ECONNABORTED' || code === 'ETIMEDOUT' || msg.includes('timeout')) {
    return isTagalog
      ? 'Masyadong matagal ang sagot ng server. Suriin ang iyong internet connection at subukan muli.'
      : 'The request timed out. Please check your internet connection and try again.';
  }

  if (isOfflineOrNetworkError(error)) {
    return isTagalog
      ? 'Mukhang offline ka o mahina ang internet connection. Kumonekta muli sa internet at pindutin ang Subukan Muli.'
      : 'You appear to be offline or have an unstable internet connection. Reconnect and try again.';
  }

  return (
    error?.response?.data?.message ||
    error?.userMessage ||
    (isTagalog
      ? 'Nagkaroon ng problema sa koneksyon. Pakisubukan muli.'
      : 'Something went wrong while contacting VehiCare. Please try again.')
  );
};

// Server/runtime text that must never reach a toast or modal.
const TECHNICAL_MESSAGE = /SQLSTATE|exception|stack trace|undefined|call to|on null|array offset|no query results|server error|status code \d{3}|ERR_[A-Z_]+|network error|unexpected token|is not a function/i;

/**
 * One user-facing sentence for any failed request or thrown error: field
 * validation first, then a clean server message, never internal error text.
 */
export const getErrorMessage = (error, fallback = 'Something went wrong. Please try again.', language = 'en') => {
  if (!error || isRequestCancelledError(error)) return fallback;

  const status = error?.response?.status;
  const data = error?.response?.data;
  if (!error.response && isOfflineOrNetworkError(error)) return getFriendlyNetworkMessage(error, language);
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 429) return "You're doing that too often. Please wait a moment and try again.";

  const fieldErrors = data?.errors && typeof data.errors === 'object'
    ? Object.values(data.errors).flat().filter(v => typeof v === 'string')
    : [];
  const candidate =
    (status === 422 && fieldErrors[0]) ||
    data?.message ||
    data?.error?.message ||
    (!error.response ? error.message : '');
  const clean = typeof candidate === 'string' ? candidate.trim() : '';

  if (clean && !TECHNICAL_MESSAGE.test(clean)) return clean;
  if (status >= 500) return 'VehiCare ran into a problem on our side. Please try again in a moment.';
  return fallback;
};

export const setGlobalOfflineState = offline => {
  const next = Boolean(offline);
  if (lastKnownOffline === next) return;
  lastKnownOffline = next;
  connectivityListeners.forEach(listener => {
    try {
      listener(next);
    } catch {
      // ignore subscriber errors
    }
  });
};

export const getGlobalOfflineState = () => lastKnownOffline;

export const subscribeToOfflineState = listener => {
  if (typeof listener !== 'function') return () => {};
  connectivityListeners.add(listener);
  return () => {
    connectivityListeners.delete(listener);
  };
};
