<?php

namespace App\Services;

use App\Models\Diagnostic;
use App\Models\MaintenanceRecord;
use App\Models\Vehicle;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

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
        $records = MaintenanceRecord::where('vehicle_id', $vehicle->id)
            ->whereIn('status', ['pending', 'in_progress', 'completed'])
            ->get(['id', 'diagnostic_id', 'title', 'status', 'due_date', 'performed_at']);

        return $this->score($this->openDiagnostics($vehicle, $records), $records, now());
    }

    /** Problems still open on this vehicle. Asking about one problem several times is still one problem. */
    public function openDiagnostics(Vehicle $vehicle, ?Collection $records = null): Collection
    {
        $records ??= MaintenanceRecord::where('vehicle_id', $vehicle->id)
            ->whereIn('status', ['pending', 'in_progress', 'completed'])
            ->get(['id', 'diagnostic_id', 'status', 'performed_at']);

        [$fixed, $open] = Diagnostic::where('vehicle_id', $vehicle->id)
            ->with(['repairRecords' => fn ($q) => $q->where('status', 'completed')])
            ->latest('id')
            ->get(['id', 'summary', 'symptoms', 'severity', 'confidence', 'created_at', 'resolved_at'])
            ->each(fn ($d) => $d->setAttribute('fixed_at', $this->fixedAt($d, $records->where('diagnostic_id', $d->id))))
            ->partition(fn ($d) => $d->fixed_at !== null);

        return $open
            // A checkup that found nothing wrong must not cost points.
            ->reject(fn ($d) => strtoupper((string) $d->severity) === 'LOW'
                && preg_match('/\bno (apparent |visible |obvious )?(fault|issue|problem|defect|damage)|\bnormal operat/i', (string) $d->summary))
            // Fixing a problem also closes the earlier reports of it.
            ->reject(fn ($d) => $fixed->contains(fn ($f) => $f->fixed_at >= $d->created_at && self::sameProblem($f, $d)))
            ->sortByDesc(fn ($d) => self::SEVERITY_POINTS[strtoupper((string) $d->severity)] ?? 12)
            ->reduce(fn ($kept, $d) => $kept->contains(fn ($k) => self::sameProblem($k, $d)) ? $kept : $kept->push($d), collect());
    }

    /** When it was marked fixed, repaired, or had its last follow-up task finished; null while open. */
    private function fixedAt(Diagnostic $diagnostic, Collection $tasks): ?CarbonInterface
    {
        $tasksDone = $tasks->isNotEmpty() && $tasks->every(fn ($t) => $t->status === 'completed');
        $repair = $diagnostic->repairRecords->sortByDesc('performed_at')->first();

        return $diagnostic->resolved_at
            ?? ($repair ? ($repair->performed_at ?? $repair->created_at) : null)
            ?? ($tasksDone ? ($tasks->max('performed_at') ?? $diagnostic->created_at) : null);
    }

    /**
     * shortcut: compares words, so the same problem described in two languages counts twice; use an AI-given problem id if that matters.
     */
    public static function sameProblem($a, $b): bool
    {
        foreach (['symptoms', 'summary'] as $field) {
            $one = self::problemWords((string) data_get($a, $field));
            $two = self::problemWords((string) data_get($b, $field));
            if (! $one || ! $two) {
                continue;
            }
            foreach ([['fron', 'rear'], ['fron', 'back'], ['left', 'righ'], ['hara', 'liko'], ['kali', 'kana']] as [$x, $y]) {
                if ((in_array($x, $one) && in_array($y, $two)) || (in_array($y, $one) && in_array($x, $two))) {
                    return false;
                }
            }
            $shared = count(array_intersect($one, $two));
            if (($shared >= 2 && $shared / min(count($one), count($two)) >= 0.6) || ($shared === count($one) && $shared === count($two))) {
                return true;
            }
        }

        return false;
    }

    /** @return string[] first letters of the words that say what is wrong ("brakes", "braking" => "brak") */
    private static function problemWords(string $text): array
    {
        preg_match_all('/\pL{3,}/u', mb_strtolower($text), $matches);
        $filler = ['the', 'and', 'for', 'with', 'when', 'while', 'from', 'that', 'this', 'there', 'your', 'you', 'its', 'has', 'have', 'are', 'was',
            'can', 'may', 'could', 'should', 'very', 'like', 'likely', 'possible', 'possibly', 'caused', 'cause', 'due', 'issue', 'problem',
            'vehicle', 'motorcycle', 'motor', 'car', 'bike', 'make', 'makes', 'making', 'noise', 'noises', 'sound', 'sounds',
            'ang', 'mga', 'yung', 'kapag', 'pag', 'may', 'aking', 'ito', 'habang', 'kong'];

        return array_values(array_unique(array_map(fn ($w) => mb_substr($w, 0, 4), array_diff($matches[0], $filler))));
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
