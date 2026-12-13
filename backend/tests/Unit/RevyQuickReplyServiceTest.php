<?php

namespace Tests\Unit;

use App\Services\AI\RevyQuickReplyService;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

class RevyQuickReplyServiceTest extends TestCase
{
    #[Test]
    public function small_talk_gets_a_fixed_reply_in_the_settings_language(): void
    {
        $service = new RevyQuickReplyService();

        $this->assertSame('greeting', $service->reply('Hello Revy!', 'en', 'Mark', 'Yamaha Sniper 150')['kind']);
        $this->assertSame('thanks', $service->reply('salamat po', 'fil')['kind']);
        $this->assertSame('capability', $service->reply('what can you do?', 'taglish')['kind']);
        $this->assertStringContainsString('Mark', $service->reply('hi', 'en', 'Mark')['response']);
        $this->assertNotEmpty($service->reply('hi', 'fil')['suggested_actions']);
    }

    #[Test]
    public function real_questions_and_answers_to_revy_go_to_the_ai(): void
    {
        $service = new RevyQuickReplyService();

        $this->assertNull($service->reply('hi my brakes squeak', 'en'));
        $this->assertNull($service->reply('what is the best oil', 'en'));
        $this->assertNull($service->reply('yes', 'en'));
        // "ok" accepting Revy's offer must reach the AI
        $this->assertNull($service->reply('ok', 'en', '', '', 'Want me to schedule it?'));
        $this->assertSame('ack', $service->reply('ok', 'en', '', '', 'Your oil change is logged.')['kind']);
    }
}
