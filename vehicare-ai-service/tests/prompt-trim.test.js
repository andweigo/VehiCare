// Prompts include only the rules that can apply to the current message (fewer tokens per Gemini call).
import assert from 'assert';
import { buildDiagnosisPrompt } from '../src/prompts/diagnosis.prompt.js';

const car = { type: 'Car', brand: 'Toyota', model: 'Vios', year: '2019', is_saved_vehicle: true };
const moto = { type: 'Motorcycle', brand: 'Honda', model: 'Click 125i', year: '2022', is_saved_vehicle: true };
const free = { plan: 'free' };

const general = buildDiagnosisPrompt({ vehicleContext: car, symptoms: 'How often should I change my engine oil?', userLanguage: 'en', entitlements: free });
assert(!general.includes('VEHICLE REGISTRATION RULES'), 'General question must not carry vehicle registration rules');
assert(!general.includes('MAINTENANCE FOLLOW-UP RULES'), 'No follow-up rules without conversation history');
assert(general.includes('action_proposal'), 'Action proposal format is still described once');

const addVehicle = buildDiagnosisPrompt({ vehicleContext: car, symptoms: 'Add my 2022 Honda Click 125i motorcycle', userLanguage: 'en', entitlements: free });
assert(addVehicle.includes('VEHICLE REGISTRATION RULES'), 'Adding a vehicle keeps the registration rules');

const carDiag = buildDiagnosisPrompt({ vehicleContext: car, symptoms: 'My engine shakes when idling and the check engine light is on.', userLanguage: 'en', entitlements: free });
assert(carDiag.includes('Focus on systems for 2019 Toyota Vios.'), 'Car prompt keeps the car rule');
assert(!carDiag.includes('BICYCLE') && !carDiag.includes('starter relay, stator'), 'Car prompt drops bicycle and motorcycle rules');
assert(!carDiag.includes('When a vehicle mismatch is detected in media'), 'No photo-mismatch template without a photo');
assert(carDiag.includes('"maintenance_tasks"') && carDiag.includes('"professional_help"'), 'Diagnostic reply fields are all still listed');

const motoDiag = buildDiagnosisPrompt({ vehicleContext: moto, symptoms: 'It clicks but will not start.', userLanguage: 'en', entitlements: free });
assert(motoDiag.includes('starter relay, stator'), 'Motorcycle prompt keeps the motorcycle rule');

const photo = buildDiagnosisPrompt({ vehicleContext: car, symptoms: 'What is this warning light?', userLanguage: 'en', entitlements: free, hasMedia: true, inputType: 'image', mediaMime: 'image/jpeg' });
assert(photo.includes('When a vehicle mismatch is detected in media'), 'Photo prompt keeps the mismatch template');

console.log('prompt-trim tests passed');
