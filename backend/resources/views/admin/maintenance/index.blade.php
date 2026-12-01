<x-admin-layout>
    <x-slot name="header">Maintenance</x-slot>

    <div class="space-y-6">

        <!-- Open Key Metrics Strip -->
        <section class="vc-surface grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x overflow-hidden" style="border-color: var(--vc-border);">
            <div class="p-5" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Total fleet</p>
                <p class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($totalVehicles) }}</p>
            </div>
            <div class="p-5 border-l lg:border-l-0" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Needs attention</p>
                <p class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-accent-ink);">{{ number_format($vehiclesNeedingAttention) }}</p>
            </div>
            <div class="p-5" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Maintenance logs</p>
                <p class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($totalDiagnostics) }}</p>
            </div>
            <div class="p-5 border-l lg:border-l-0" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Shop advised</p>
                <p class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($proHelpCount) }}</p>
            </div>
        </section>

        <!-- Quiet Inline Severity Summary + Filter Row -->
        <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-4 text-xs">
                <span class="vc-dot" style="color: var(--vc-success);">Low {{ number_format($lowCount) }}</span>
                <span class="vc-dot" style="color: var(--vc-warning);">Moderate {{ number_format($moderateCount) }}</span>
                <span class="vc-dot" style="color: var(--vc-accent-ink);">High {{ number_format($highCount) }}</span>
                <span class="vc-dot" style="color: var(--vc-danger);">Critical {{ number_format($criticalCount) }}</span>
            </div>

            <form method="GET" action="{{ route('admin.maintenance.index') }}" class="flex flex-wrap items-center gap-2">
                <select name="severity" onchange="this.form.submit()" class="vc-input px-3 py-1.5 text-xs">
                    <option value="all" {{ request('severity') == 'all' ? 'selected' : '' }}>All severities</option>
                    <option value="low" {{ request('severity') == 'low' ? 'selected' : '' }}>Low</option>
                    <option value="moderate" {{ request('severity') == 'moderate' ? 'selected' : '' }}>Moderate</option>
                    <option value="high" {{ request('severity') == 'high' ? 'selected' : '' }}>High</option>
                    <option value="critical" {{ request('severity') == 'critical' ? 'selected' : '' }}>Critical</option>
                </select>
                <input type="text" name="search" value="{{ request('search') }}" placeholder="Search user or symptoms..." class="vc-input px-3 py-1.5 text-xs">
                <button type="submit" class="vc-btn-primary px-3.5 py-1.5 text-xs cursor-pointer">Filter</button>
            </form>
        </div>

        <!-- Maintenance Table -->
        <div class="vc-surface overflow-hidden">
            @if($maintenanceItems->count() > 0)
                <div class="overflow-x-auto">
                    <table class="vc-table">
                        <thead>
                            <tr>
                                <th>User</th>
                                <th>Vehicle</th>
                                <th>Summary</th>
                                <th>Severity</th>
                                <th>Recommendation</th>
                                <th>Date</th>
                            </tr>
                        </thead>
                        <tbody>
                            @foreach($maintenanceItems as $item)
                                @php
                                    $sev = strtoupper($item->severity ?? 'LOW');
                                    $sevColor = match($sev) {
                                        'CRITICAL' => 'var(--vc-danger)',
                                        'HIGH' => 'var(--vc-accent-ink)',
                                        'MODERATE' => 'var(--vc-warning)',
                                        default => 'var(--vc-success)',
                                    };
                                @endphp
                                <tr>
                                    <td>
                                        <p class="font-semibold" style="color: var(--vc-ink);">{{ $item->user->name ?? 'Guest' }}</p>
                                        <p class="text-[11px]" style="color: var(--vc-ink-muted);">{{ $item->user->email ?? '—' }}</p>
                                    </td>
                                    <td class="whitespace-nowrap" style="color: var(--vc-ink);">
                                        {{ $item->vehicle->vehicleBrand->name ?? $item->vehicle->custom_brand ?? 'Vehicle' }}
                                        {{ $item->vehicle->vehicleModel->name ?? $item->vehicle->custom_model ?? '' }}
                                    </td>
                                    <td class="max-w-xs truncate">
                                        <p class="font-medium truncate" style="color: var(--vc-ink);">{{ $item->summary ?: 'Diagnostic log' }}</p>
                                        <p class="text-[11px] truncate" style="color: var(--vc-ink-muted);">{{ $item->symptoms ?: '—' }}</p>
                                    </td>
                                    <td class="whitespace-nowrap">
                                        <span class="vc-dot" style="color: {{ $sevColor }};">{{ ucfirst(strtolower($sev)) }}</span>
                                    </td>
                                    <td class="whitespace-nowrap text-xs" style="color: {{ $item->professional_help_recommended ? 'var(--vc-accent-ink)' : 'var(--vc-ink-soft)' }};">
                                        {{ $item->professional_help_recommended ? 'Shop advised' : 'Self check' }}
                                    </td>
                                    <td class="text-xs whitespace-nowrap" style="color: var(--vc-ink-muted);">
                                        {{ $item->created_at ? $item->created_at->timezone(config('app.admin_timezone'))->format('M d, Y') : '—' }}
                                    </td>
                                </tr>
                            @endforeach
                        </tbody>
                    </table>
                </div>
                @if($maintenanceItems->hasPages())
                    <div class="px-5 py-3.5 border-t" style="border-color: var(--vc-border);">
                        {{ $maintenanceItems->links() }}
                    </div>
                @endif
            @else
                <div class="py-12 text-center text-xs" style="color: var(--vc-ink-muted);">
                    No maintenance logs found.
                </div>
            @endif
        </div>

    </div>
</x-admin-layout>
