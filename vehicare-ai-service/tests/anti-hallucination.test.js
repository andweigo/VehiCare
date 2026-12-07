import assert from 'assert';
import { applyAntiHallucinationGuard } from '../src/services/diagnosis.service.js';

const run = () => {
  console.log('================================================================');
  console.log('VehiCare AI Service - Anti-Hallucination Guard Suite');
  console.log('================================================================');

  // 1. Scrubs fabricated OBD-II / DTC codes not provided by the user
  const fabricated = {
    summary: 'Your check engine light indicates code P0300 random misfire and P0420 catalyst fault.',
    possible_causes: [
      { cause: 'Misfire (P0300)', explanation: 'Likely ignition coil causing P0301.' },
    ],
    recommended_actions: ['Scan for P0300 and inspect spark plugs'],
    confidence: { score: 65, level: 'MEDIUM', reason: 'Based on symptoms.' },
  };
  const guarded = applyAntiHallucinationGuard(fabricated, {
    symptoms: 'My engine shakes at idle and the check engine light is on.',
    history: [],
    hasMedia: false,
  });
  assert.ok(guarded.strippedCodes.includes('P0300'), 'Should detect fabricated P0300');
  assert.ok(guarded.strippedCodes.includes('P0420'), 'Should detect fabricated P0420');
  assert.ok(guarded.strippedCodes.includes('P0301'), 'Should detect fabricated P0301');
  assert.ok(!guarded.data.summary.includes('P0300'), 'Summary must not contain fabricated P0300');
  assert.ok(!guarded.data.possible_causes[0].cause.includes('P0300'), 'Causes must not contain fabricated P0300');
  console.log('[PASS] Fabricated OBD-II / DTC codes are scrubbed when not provided by the user');

  // 2. Preserves OBD-II codes explicitly provided by the user
  const preserved = applyAntiHallucinationGuard(
    {
      summary: 'Code P0420 usually points to catalyst efficiency below threshold.',
      confidence: { score: 80, level: 'HIGH', reason: 'User provided OBD code P0420.' },
    },
    {
      symptoms: 'My OBD scanner showed P0420 on my 2019 Toyota Vios.',
      history: [],
      hasMedia: false,
    },
  );
  assert.strictEqual(preserved.strippedCodes.length, 0, 'Must not strip user-provided code');
  assert.ok(preserved.data.summary.includes('P0420'), 'Must preserve user-provided P0420');
  console.log('[PASS] User-provided OBD-II codes are preserved');

  // 3. Caps overconfident HIGH diagnosis when input is brief/vague with no media or history
  const overconfident = applyAntiHallucinationGuard(
    {
      summary: 'Your timing chain is definitely stretched.',
      confidence: { score: 90, level: 'VERY_HIGH', reason: 'Certain diagnosis.' },
    },
    {
      symptoms: 'weird engine noise',
      history: [],
      hasMedia: false,
    },
  );
  assert.strictEqual(overconfident.confidenceCapped, true, 'Should cap confidence on brief vague input');
  assert.strictEqual(overconfident.data.confidence.level, 'LOW');
  assert.ok(overconfident.data.confidence.score <= 50);
  console.log('[PASS] Overconfident diagnosis on brief vague input is capped to LOW');

  // 4. Does NOT cap confidence when media is attached or detailed symptoms are given
  const withMedia = applyAntiHallucinationGuard(
    {
      summary: 'Worn brake pad visible in photo.',
      confidence: { score: 85, level: 'HIGH', reason: 'Clearly visible in photo.' },
    },
    {
      symptoms: 'brake noise',
      history: [],
      hasMedia: true,
    },
  );
  assert.strictEqual(withMedia.confidenceCapped, false, 'Should not cap confidence when media is attached');
  assert.strictEqual(withMedia.data.confidence.level, 'HIGH');
  console.log('[PASS] Confidence is preserved when media evidence is attached');

  console.log('================================================================');
  console.log('Anti-Hallucination Guard Suite: all checks passed');
  console.log('================================================================');
};

run();
