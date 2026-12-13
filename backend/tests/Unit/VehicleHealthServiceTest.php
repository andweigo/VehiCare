<?php

namespace Tests\Unit;

use App\Services\VehicleHealthService;
use Carbon\Carbon;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

class VehicleHealthServiceTest extends TestCase
{
    private function score(array $diagnostics, array $records = []): array
    {
        return (new VehicleHealthService())->score($diagnostics, $records, Carbon::parse('2026-12-13'));
    }

    private function diag(string $severity, string $createdAt, int $confidence = 85, string $summary = 'Squeak'): array
    {
        return ['id' => 1, 'summary' => $summary, 'severity' => $severity, 'confidence' => $confidence, 'created_at' => $createdAt];
    }

    #[Test]
    public function a_clean_garage_is_optimal(): void
    {
        $this->assertSame(100, $this->score([])['score']);
        $this->assertSame('OPTIMAL', $this->score([])['code']);
    }

    #[Test]
    public function minor_issues_fade_with_age_but_serious_ones_do_not(): void
    {
        $this->assertSame(88, $this->score([$this->diag('MODERATE', '2026-12-10')])['score']);
        $this->assertSame(100, $this->score([$this->diag('MODERATE', '2026-10-01')])['score']);
        $this->assertSame(78, $this->score([$this->diag('HIGH', '2026-10-01', 85, 'Engine knock')])['score']);
    }

    #[Test]
    public function low_confidence_guesses_count_less(): void
    {
        $this->assertSame(94, $this->score([$this->diag('MODERATE', '2026-12-10', 30)])['score']);
    }

    #[Test]
    public function an_open_serious_safety_issue_caps_the_score(): void
    {
        $result = $this->score([$this->diag('HIGH', '2026-12-10', 85, 'Worn brake pads')]);
        $this->assertSame(40, $result['score']);
        $this->assertSame('CRITICAL', $result['code']);
    }

    #[Test]
    public function a_diagnosis_with_all_follow_ups_done_no_longer_counts(): void
    {
        $records = [['diagnostic_id' => 1, 'status' => 'completed', 'title' => 'Inspect brakes', 'due_date' => null]];
        $this->assertSame(100, $this->score([$this->diag('HIGH', '2026-12-10')], $records)['score']);
    }

    #[Test]
    public function only_scheduled_tasks_can_be_overdue(): void
    {
        $records = [
            ['diagnostic_id' => null, 'status' => 'pending', 'title' => 'Change engine oil', 'due_date' => '2026-12-08'],
            ['diagnostic_id' => null, 'status' => 'pending', 'title' => 'Check lights', 'due_date' => null],
        ];
        $result = $this->score([], $records);
        $this->assertSame(96, $result['score']);
        $this->assertSame('GOOD', $result['code']);
        $this->assertCount(1, $result['factors']);
    }
}
