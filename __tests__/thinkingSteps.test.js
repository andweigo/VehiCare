import { pickThinkingSteps } from '../src/utils/thinkingSteps';

const v = 'Yamaha Sniper 150';

test('matches the prompt instead of a fixed script', () => {
  expect(pickThinkingSteps({ text: 'what is the best oil for my vehicle', vehicleName: v })[0]).toBe('Reading your question');
  expect(pickThinkingSteps({ text: 'my brakes squeak when stopping', vehicleName: v })[0]).toBe('Reading your vehicle symptoms');
  expect(pickThinkingSteps({ text: 'hello', vehicleName: v })).toEqual(['Reading your message', 'Writing a reply']);
  expect(pickThinkingSteps({ text: 'check upcoming maintenance', vehicleName: v })[0]).toBe('Understanding your request');
  expect(pickThinkingSteps({ text: 'yes', lastAssistantText: 'Want me to schedule it?' })[0]).toBe('Reading your answer');
  expect(pickThinkingSteps({ text: '', hasImage: true, vehicleName: v })[0]).toBe('Looking at your photo');
  expect(pickThinkingSteps({ text: 'what', vehicleName: v })[0]).toBe('Reading your question');
});

test('uses the vehicle name, with a safe fallback', () => {
  expect(pickThinkingSteps({ text: 'my engine knocks', vehicleName: v })[1]).toBe(`Checking your ${v} profile`);
  expect(pickThinkingSteps({ text: 'my engine knocks' })[1]).toBe('Checking your vehicle profile');
});
