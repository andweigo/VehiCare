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
