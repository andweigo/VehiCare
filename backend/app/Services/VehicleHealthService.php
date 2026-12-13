<?php

namespace App\Services;

use App\Models\Diagnostic;
use App\Models\MaintenanceRecord;
use App\Models\Vehicle;
use Carbon\CarbonInterface;

/**
 * The one vehicle health score used by the app, Revy and every screen.
 *
 * Score = 100 minus explained penalties:
 *  - open diagnoses, weighted by severity × AI confidence; LOW/MODERATE fade out with age (HIGH/CRITICAL never fade);
 *  - overdue scheduled tasks, growing with how late they are, heavier for safety systems.
 * An open serious safety issue caps the score no matter how good everything else is.
 */
class VehicleHealthService
{
    private const SEVERITY_POINTS = ['CRITICAL' => 30, 'HIGH' => 22, 'MODERATE' => 12, 'MEDIUM' => 12, 'LOW' => 6];
    private const FADE_START_DAYS = 14;
    private const FADE_END_DAYS = 45;
    private const SAFETY_RE = '/\b(brake|tire|tyre|steer|fuel\s+leak|airbag|suspension|wheel)/i';

    public function forVehicle(Vehicle $vehicle): array
    {
        $diagnostics = Diagnostic::where('vehicle_id', $vehicle->id)
            // Works before the resolved_at migration has run.
            ->when(self::hasResolvedColumn(), fn ($q) => $q->whereNull('resolved_at'))
            ->whereDoesntHave('repairRecords', fn ($q) => $q->where('status', 'completed'))
            ->get(['id', 'summary', 'symptoms', 'severity', 'confidence', 'created_at']);

        $records = MaintenanceRecord::where('vehicle_id', $vehicle->id)
            ->whereIn('status', ['pending', 'in_progress', 'completed'])
            ->get(['id', 'diagnostic_id', 'title', 'status', 'due_date']);

        return $this->score($diagnostics, $records, now());
    }

    private static ?bool $hasResolvedColumn = null;

    private static function hasResolvedColumn(): bool
    {
        return self::$hasResolvedColumn ??= \Illuminate\Support\Facades\Schema::hasColumn('diagnostics', 'resolved_at');
    }

    /**
     * Pure scoring so it can be tested without a database.
     *
     * @param  iterable  $openDiagnostics  diagnoses not repaired or marked resolved
     * @param  iterable  $records  maintenance records of the vehicle
     */
    public function score(iterable $openDiagnostics, iterable $records, CarbonInterface $now): array
    {
        $records = collect($records);
        $factors = [];
        $cap = 100;
        $hasSerious = false;
        $hasOpenIssue = false;

        foreach ($openDiagnostics as $diagnostic) {
            // A diagnosis whose follow-up tasks are all done counts as handled.
            $linked = $records->where('diagnostic_id', data_get($diagnostic, 'id'));
            if ($linked->isNotEmpty() && $linked->whereIn('status', ['pending', 'in_progress'])->isEmpty()) {
                continue;
            }

            $severity = strtoupper((string) data_get($diagnostic, 'severity', 'MODERATE'));
            $base = self::SEVERITY_POINTS[$severity] ?? 12;
            $confidence = (int) data_get($diagnostic, 'confidence', 65);
            $confidenceFactor = $confidence < 40 ? 0.5 : ($confidence < 65 ? 0.8 : 1.0);

            $ageDays = $this->ageInDays(data_get($diagnostic, 'created_at'), $now);
            $isSerious = in_array($severity, ['HIGH', 'CRITICAL'], true);
            $fade = $isSerious ? 1.0 : $this->fadeFactor($ageDays);

            $points = (int) round($base * $confidenceFactor * $fade);
            $title = $this->shortTitle(data_get($diagnostic, 'summary') ?: data_get($diagnostic, 'symptoms') ?: 'Reported issue');
            if ($points > 0) {
                $factors[] = [
                    'label' => $title,
                    'detail' => strtolower($severity) . ' issue',
                    'points' => -$points,
                    'diagnostic_id' => data_get($diagnostic, 'id'),
                ];
                $hasOpenIssue = true;
                $hasSerious = $hasSerious || $isSerious;
            }

            $text = (string) data_get($diagnostic, 'summary') . ' ' . (string) data_get($diagnostic, 'symptoms');
            if ($severity === 'CRITICAL') {
                $cap = min($cap, 50);
            }
            if ($isSerious && preg_match(self::SAFETY_RE, $text)) {
                $cap = min($cap, 40);
            }
        }

        $overduePenalty = 0;
        foreach ($records as $record) {
            $dueDate = data_get($record, 'due_date');
            if (!in_array(data_get($record, 'status'), ['pending', 'in_progress'], true) || !$dueDate) {
                continue;
            }
            $daysLate = $this->ageInDays($dueDate, $now);
            if ($daysLate <= 0) {
                continue;
            }
            $points = min(10, 4 + intdiv($daysLate, 7));
            if (preg_match(self::SAFETY_RE, (string) data_get($record, 'title'))) {
                $points = (int) ceil($points * 1.5);
            }
            $points = min($points, 30 - $overduePenalty);
            if ($points <= 0) {
                break;
            }
            $overduePenalty += $points;
            $factors[] = [
                'label' => $this->shortTitle((string) data_get($record, 'title')),
                'detail' => $daysLate === 1 ? '1 day overdue' : "{$daysLate} days overdue",
                'points' => -$points,
            ];
        }

        $raw = 100 + array_sum(array_column($factors, 'points'));
        $score = max(10, min($cap, $raw));
        if ($score < $raw) {
            $factors[] = ['label' => 'Serious open issue', 'detail' => 'score limited until it is fixed', 'points' => $score - $raw];
        }

        usort($factors, fn ($a, $b) => $a['points'] <=> $b['points']);

        // The label never sounds better than the worst open item, even when the number is still high.
        $status = match (true) {
            $hasSerious => $this->status(min($score, 49)),
            $hasOpenIssue => $this->status(min($score, 69)),
            $overduePenalty > 0 => $this->status(min($score, 84)),
            default => $this->status($score),
        };

        return ['score' => $score, ...$status, 'factors' => $factors];
    }

    private function status(int $score): array
    {
        return match (true) {
            $score >= 85 => ['label' => 'Optimal', 'code' => 'OPTIMAL'],
            $score >= 70 => ['label' => 'Maintenance Due Soon', 'code' => 'GOOD'],
            $score >= 50 => ['label' => 'Needs Attention', 'code' => 'ATTENTION'],
            default => ['label' => 'Needs Immediate Attention', 'code' => 'CRITICAL'],
        };
    }

    private function fadeFactor(int $ageDays): float
    {
        if ($ageDays <= self::FADE_START_DAYS) {
            return 1.0;
        }
        if ($ageDays >= self::FADE_END_DAYS) {
            return 0.0;
        }

        return 1 - ($ageDays - self::FADE_START_DAYS) / (self::FADE_END_DAYS - self::FADE_START_DAYS);
    }

    private function ageInDays($date, CarbonInterface $now): int
    {
        if (!$date) {
            return 0;
        }
        $date = $date instanceof CarbonInterface ? $date : \Carbon\Carbon::parse($date);

        return (int) floor($date->copy()->startOfDay()->diffInDays($now->copy()->startOfDay(), false));
    }

    private function shortTitle(string $text): string
    {
        $text = trim(preg_replace('/\s+/', ' ', $text));

        return mb_strlen($text) > 48 ? rtrim(mb_substr($text, 0, 45)) . '…' : $text;
    }
}
