<?php

namespace App\Services\AI;

/**
 * Fixed, free replies for small talk (greetings, thanks, acknowledgements, "what can you do").
 * These never reach Gemini and never use a consultation, so simple messages cost nothing.
 */
class RevyQuickReplyService
{
    private const GREETING_RE = '/^(?:hi+|hello|hey|yo|good\s+(?:morning|afternoon|evening|day)|kumusta|kamusta|musta|magandang\s+(?:umaga|hapon|gabi))(?:\s+(?:revy|po|there))*$/u';
    private const THANKS_RE = '/^(?:thanks?(?:\s+(?:a\s+lot|so\s+much|po))?|thank\s+you(?:\s+(?:so\s+much|po))?|ty|tysm|salamat(?:\s+po)?|maraming\s+salamat(?:\s+po)?)(?:\s+(?:revy|po))*$/u';
    private const ACK_RE = '/^(?:ok(?:ay)?|okey|k|sige(?:\s+po)?|got\s+it|alright|noted|cool|nice|great|ayos|gets)$/u';
    private const CAPABILITY_RE = '/^(?:help|what\s+can\s+you\s+do|who\s+are\s+you|what\s+is\s+revy|who\s+is\s+revy|ano\s+(?:ang\s+)?kaya\s+mo(?:ng\s+gawin)?|sino\s+ka|ano\s+ang\s+revy)$/u';

    /**
     * @return array{kind: string, response: string, suggested_actions: array}|null  null = let the AI answer
     */
    public function reply(string $text, string $language, string $firstName = '', string $vehicleName = '', string $lastAssistantText = ''): ?array
    {
        $normalized = trim(preg_replace('/[\s]+/u', ' ', preg_replace('/[^\p{L}\p{N}\s]/u', '', mb_strtolower($text))));
        if ($normalized === '' || mb_strlen($normalized) > 60) {
            return null;
        }

        $kind = match (true) {
            (bool) preg_match(self::GREETING_RE, $normalized) => 'greeting',
            (bool) preg_match(self::THANKS_RE, $normalized) => 'thanks',
            (bool) preg_match(self::CAPABILITY_RE, $normalized) => 'capability',
            // "ok"/"sige" right after Revy asked something is an answer (e.g. accepting an offer): let the AI handle it.
            (bool) preg_match(self::ACK_RE, $normalized) && !str_contains($lastAssistantText, '?') => 'ack',
            default => null,
        };
        if ($kind === null) {
            return null;
        }

        $lang = in_array($language, ['en', 'fil', 'taglish'], true) ? $language : 'en';
        $name = $firstName !== '' ? ' ' . $firstName : '';
        $vehicle = $vehicleName !== '' ? $vehicleName : match ($lang) {
            'fil' => 'sasakyan mo',
            'taglish' => 'vehicle mo',
            default => 'your vehicle',
        };
        $theVehicle = $vehicleName !== '' ? ($lang === 'en' ? "your {$vehicleName}" : $vehicleName) : $vehicle;

        $options = self::REPLIES[$kind][$lang];
        $template = $options[array_rand($options)];

        return [
            'kind' => $kind,
            'response' => strtr($template, ['{name}' => $name, '{vehicle}' => $theVehicle]),
            'suggested_actions' => self::CHIPS[$lang],
        ];
    }

    private const REPLIES = [
        'greeting' => [
            'en' => [
                'Hi{name}! How is {vehicle} doing today? Tell me about any noise, warning light, or service you need help with.',
                'Hey{name}! Ready when you are. What can I check on {vehicle} today?',
            ],
            'fil' => [
                'Kumusta{name}! Kumusta ang {vehicle} ngayon? Sabihin mo lang kung may ingay, ilaw na nagbababala, o serbisyong kailangan.',
                'Magandang araw{name}! Ano ang gusto mong ipasuri sa {vehicle} ngayon?',
            ],
            'taglish' => [
                'Hi{name}! Kumusta ang {vehicle} today? Sabihin mo lang kung may noise, warning light, o service na kailangan.',
                'Hey{name}! Ready ako. Ano ang ipa-check natin sa {vehicle} today?',
            ],
        ],
        'thanks' => [
            'en' => [
                'You are welcome{name}! I am here whenever {vehicle} needs anything.',
                'Anytime{name}! Ride safe, and message me if anything comes up.',
            ],
            'fil' => [
                'Walang anuman{name}! Nandito lang ako kapag may kailangan ang {vehicle}.',
                'Walang problema{name}! Ingat sa biyahe, at magtanong ka lang kapag may napansin ka.',
            ],
            'taglish' => [
                'Walang anuman{name}! Nandito lang ako kapag may kailangan ang {vehicle}.',
                'Anytime{name}! Ingat sa byahe, message mo lang ako kapag may napansin ka.',
            ],
        ],
        'ack' => [
            'en' => [
                'Got it! Anything else you want me to check on {vehicle}?',
                'Okay! I am here if you need anything else.',
            ],
            'fil' => [
                'Sige! May iba ka pa bang gustong ipasuri sa {vehicle}?',
                'Okay! Nandito lang ako kung may kailangan ka pa.',
            ],
            'taglish' => [
                'Sige! May iba ka pa bang gustong i-check sa {vehicle}?',
                'Okay! Nandito lang ako if may kailangan ka pa.',
            ],
        ],
        'capability' => [
            'en' => [
                "I am Revy, a pit-crew assistant for {vehicle}. I can:\n• Diagnose problems from a description, photo, video, or sound\n• Explain maintenance and DIY steps\n• Schedule and track maintenance, log services, and sum up expenses\n• Help you find nearby repair shops\nJust tell me what is going on!",
            ],
            'fil' => [
                "Ako si Revy, ang katuwang mo para sa {vehicle}. Kaya kong:\n• Suriin ang problema mula sa paglalarawan, larawan, video, o tunog\n• Ipaliwanag ang maintenance at mga hakbang na DIY\n• Mag-iskedyul at magtala ng maintenance, serbisyo, at gastos\n• Tulungan kang maghanap ng malapit na repair shop\nSabihin mo lang kung ano ang nangyayari!",
            ],
            'taglish' => [
                "Ako si Revy, ang pit-crew assistant mo para sa {vehicle}. Kaya kong:\n• I-diagnose ang problem from a description, photo, video, o sound\n• I-explain ang maintenance at DIY steps\n• Mag-schedule at mag-track ng maintenance, services, at expenses\n• Tulungan kang maghanap ng nearby repair shops\nSabihin mo lang kung ano ang nangyayari!",
            ],
        ],
    ];

    private const CHIPS = [
        'en' => [
            ['label' => 'Check upcoming maintenance', 'kind' => 'prompt', 'prompt' => 'Check my upcoming maintenance'],
            ['label' => 'Find nearby repair shops', 'kind' => 'navigate', 'route' => 'RepairShops'],
        ],
        'fil' => [
            ['label' => 'Tingnan ang paparating na maintenance', 'kind' => 'prompt', 'prompt' => 'Ano ang upcoming maintenance ko?'],
            ['label' => 'Maghanap ng repair shop', 'kind' => 'navigate', 'route' => 'RepairShops'],
        ],
        'taglish' => [
            ['label' => 'I-check ang upcoming maintenance', 'kind' => 'prompt', 'prompt' => 'I-check ang upcoming maintenance ko'],
            ['label' => 'Hanapin ang repair shops', 'kind' => 'navigate', 'route' => 'RepairShops'],
        ],
    ];
}
