<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MaintenanceRecord extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'vehicle_id',
        'diagnostic_id',
        'title',
        'description',
        'service_type',
        'performed_at',
        'due_date',
        'status',
        'cost',
        'odometer',
        'notes',
        'is_inspection',
        'urgency',
    ];

    protected $casts = [
        'performed_at' => 'datetime',
        'due_date' => 'datetime',
        'cost' => 'float',
        'odometer' => 'integer',
        'is_inspection' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function diagnostic(): BelongsTo
    {
        return $this->belongsTo(Diagnostic::class);
    }

    // The database columns hold no more than this (TIMESTAMP ends in January 2038).
    public const MAX_COST = 9999999;
    public const MAX_ODOMETER = 9999999;
    public const EARLIEST_DATE = '1980-01-01';
    public const LATEST_DATE = '2037-12-31';

    /** Rules shared by adding and editing a record. "Tomorrow" leaves room for time zones ahead of the server. */
    public static function valueRules(): array
    {
        return [
            'description' => 'nullable|string|max:5000',
            'notes' => 'nullable|string|max:5000',
            'cost' => 'nullable|numeric|min:0|max:' . self::MAX_COST,
            'odometer' => 'nullable|integer|min:0|max:' . self::MAX_ODOMETER,
            'performed_at' => 'nullable|date|after_or_equal:' . self::EARLIEST_DATE . '|before_or_equal:tomorrow',
            'due_date' => 'nullable|date|after_or_equal:' . self::EARLIEST_DATE . '|before_or_equal:' . self::LATEST_DATE,
        ];
    }

    /** Minutes after completion during which a mistaken "done" can still be reopened. */
    public const REOPEN_GRACE_MINUTES = 10;

    /**
     * Completing a task is final once the grace period passes: users log a new task instead of reopening,
     * so history and the health score cannot be gamed or silently rewritten.
     */
    public function blocksStatusChangeTo(?string $newStatus): bool
    {
        if ($newStatus === null || $this->status !== 'completed' || $newStatus === 'completed') {
            return false;
        }
        $completedAt = $this->performed_at ?? $this->updated_at;

        return $completedAt !== null && $completedAt->lt(now()->subMinutes(self::REOPEN_GRACE_MINUTES));
    }
}
