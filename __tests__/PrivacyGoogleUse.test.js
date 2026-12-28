import { LEGAL_VERSIONS, PRIVACY_DOCUMENT } from '../src/data/legalDocuments';

it('tells users that Google may use Revy messages, under a new policy version', () => {
  const text = JSON.stringify(PRIVACY_DOCUMENT);
  expect(text).toMatch(/free version of Google's Gemini API/);
  expect(text).toMatch(/Google may use what you send to Revy/);
  expect(text).toMatch(/do not type or upload sensitive or personal details/);
  expect(LEGAL_VERSIONS.privacy).toBe('1.1');
});
