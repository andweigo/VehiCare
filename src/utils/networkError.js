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

export const getFriendlyNetworkMessage = (error, language = 'en') => {
  const isTagalog = String(language || 'en').toLowerCase().startsWith('fil');
  const code = String(error?.code || '').toUpperCase();
  const msg = String(error?.message || '').toLowerCase();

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
