import { getErrorMessage } from '../src/utils/networkError';
import { getAiErrorMessage } from '../src/utils/aiErrorHelper';

const http = (status, data) => ({ response: { status, data } });

describe('getErrorMessage', () => {
  it('prefers the first field error on validation failures', () => {
    const err = http(422, { message: 'The email field is required. (and 1 more error)', errors: { email: ['Please enter a valid email.'] } });
    expect(getErrorMessage(err, 'fallback')).toBe('Please enter a valid email.');
  });

  it('shows a clean server message as-is', () => {
    expect(getErrorMessage(http(400, { message: 'No changes were detected for the vehicle profile.' }), 'fallback'))
      .toBe('No changes were detected for the vehicle profile.');
  });

  it('never shows internal error text', () => {
    expect(getErrorMessage(http(500, { message: 'SQLSTATE[23000]: Integrity constraint violation' }), 'fallback'))
      .toBe('VehiCare ran into a problem on our side. Please try again in a moment.');
    expect(getErrorMessage({ message: 'Request failed with status code 404', response: { status: 404, data: {} } }, 'fallback'))
      .toBe('fallback');
  });

  it('explains rate limits, expired sessions and network failures', () => {
    expect(getErrorMessage(http(429, { message: 'Too Many Attempts.' }))).toMatch(/wait a moment/);
    expect(getErrorMessage(http(401, { message: 'Unauthenticated.' }))).toMatch(/session has expired/);
    expect(getErrorMessage({ code: 'ERR_NETWORK', message: 'Network Error' })).toMatch(/offline/);
    expect(getErrorMessage({ code: 'ERR_NETWORK', message: 'Network Error', serverUnreachable: true })).toMatch(/starting up/);
  });

  it('uses the fallback for empty input', () => {
    expect(getErrorMessage(null, 'fallback')).toBe('fallback');
  });
});

describe('getAiErrorMessage edge cases', () => {
  it('does not turn a suspended-account 403 into a quota message', () => {
    const res = getAiErrorMessage({ error: http(403, { message: 'Your account has been suspended. Please contact support.' }) });
    expect(res.message).toBe('Your account has been suspended. Please contact support.');
    expect(res.code).not.toBe('LIMIT_REACHED');
  });

  it('uses the server-reported allowance in quota messages', () => {
    const res = getAiErrorMessage({ error: http(403, { reason: 'ai_limit_reached', limit: 30 }), plan: 'free' });
    expect(res.code).toBe('LIMIT_REACHED');
    expect(res.message).toContain('30-consultation');
  });

  it('asks the user to slow down on our own rate limit', () => {
    expect(getAiErrorMessage({ error: http(429, { message: 'Too Many Attempts.' }) }).code).toBe('RATE_LIMITED');
    expect(getAiErrorMessage({ error: http(429, { reason: 'QUEUE_FULL' }) }).category).toBe('temporary');
  });

  it('reports a waking server instead of blaming the connection', () => {
    expect(getAiErrorMessage({ error: { code: 'ERR_NETWORK', serverUnreachable: true } }).code).toBe('SERVER_UNREACHABLE');
  });
});
