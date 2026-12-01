<x-admin-layout>
    <x-slot name="header">Diagnostics</x-slot>

    <div class="space-y-6">

        <!-- Inline Filter Bar -->
        <form method="GET" action="{{ route('admin.diagnostics.index') }}" class="flex flex-wrap items-center gap-2.5">
            <input type="search" name="search" value="{{ request('search') }}" placeholder="Search summary or symptoms..."
                class="vc-input flex-1 min-w-[200px] px-3.5 py-2" />
            <select name="severity" class="vc-input px-3 py-2">
                <option value="">All severities</option>
                @foreach(['LOW', 'MODERATE', 'HIGH', 'CRITICAL'] as $severityOption)
                    <option value="{{ $severityOption }}" {{ request('severity') === $severityOption ? 'selected' : '' }}>{{ ucfirst(strtolower($severityOption)) }}</option>
                @endforeach
            </select>
            <select name="input_type" class="vc-input px-3 py-2">
                <option value="">All inputs</option>
                @foreach(['text', 'image', 'voice'] as $inputType)
                    <option value="{{ $inputType }}" {{ request('input_type') === $inputType ? 'selected' : '' }}>{{ ucfirst($inputType) }}</option>
                @endforeach
            </select>
            <select name="plan_tier" class="vc-input px-3 py-2">
                <option value="">All plans</option>
                @foreach(['guest', 'free', 'premium'] as $planTier)
                    <option value="{{ $planTier }}" {{ request('plan_tier') === $planTier ? 'selected' : '' }}>{{ ucfirst($planTier) }}</option>
                @endforeach
            </select>
            <button type="submit" class="vc-btn-primary px-4 py-2 text-xs cursor-pointer">Filter</button>
            @if(request()->anyFilled(['search', 'severity', 'input_type', 'plan_tier']))
                <a href="{{ route('admin.diagnostics.index') }}" class="vc-btn-ghost px-3 py-2 text-xs">Reset</a>
            @endif
            <span class="ml-auto text-xs tabular-nums" style="color: var(--vc-ink-muted);">{{ number_format($totalCount) }} logs</span>
        </form>

        <!-- Diagnostics Table -->
        <div class="vc-surface overflow-hidden">
            <div class="overflow-x-auto">
                <table class="vc-table">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>User</th>
                            <th>Vehicle</th>
                            <th>Symptoms</th>
                            <th>Severity</th>
                            <th>Est. cost</th>
                            <th class="text-right"></th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($diagnostics as $d)
                            @php
                                $veh = $d->vehicle;
                                $vehName = $veh ? (($veh->vehicleBrand?->name ?? $veh->custom_brand ?? '') . ' ' . ($veh->vehicleModel?->name ?? $veh->custom_model ?? '')) : 'Unspecified';
                                $sev = strtoupper($d->severity ?? 'LOW');
                                $minCost = (float)($d->estimated_cost_min ?? 0);
                                $maxCost = (float)($d->estimated_cost_max ?? 0);
                                $hasCost = $minCost > 0 || $maxCost > 0;
                                $sevColor = match($sev) {
                                    'CRITICAL' => 'var(--vc-danger)',
                                    'HIGH' => 'var(--vc-accent-ink)',
                                    'MODERATE' => 'var(--vc-warning)',
                                    default => 'var(--vc-success)',
                                };
                            @endphp
                            <tr>
                                <td class="whitespace-nowrap">
                                    <p class="font-mono text-xs font-medium" style="color: var(--vc-ink);">#{{ $d->id }}</p>
                                    <p class="text-[11px] capitalize" style="color: var(--vc-ink-muted);">{{ $d->plan_tier ?? 'free' }} &middot; {{ $d->input_type ?? 'text' }}</p>
                                </td>
                                <td class="font-medium whitespace-nowrap" style="color: var(--vc-ink);">
                                    {{ $d->user?->name ?? 'Guest' }}
                                </td>
                                <td class="whitespace-nowrap">
                                    {{ trim($vehName) ?: 'Vehicle' }}
                                </td>
                                <td class="max-w-xs truncate">
                                    {{ $d->symptoms ?: 'General inquiry' }}
                                </td>
                                <td class="whitespace-nowrap">
                                    <span class="vc-dot" style="color: {{ $sevColor }};">{{ ucfirst(strtolower($sev)) }}</span>
                                </td>
                                <td class="whitespace-nowrap tabular-nums font-medium" style="color: var(--vc-ink);">
                                    @if($hasCost)
                                        ₱{{ number_format($minCost, 0) }} – ₱{{ number_format($maxCost, 0) }}
                                    @else
                                        <span style="color: var(--vc-ink-muted);">—</span>
                                    @endif
                                </td>
                                <td class="text-right whitespace-nowrap">
                                    <a href="{{ route('admin.diagnostics.show', $d->id) }}" class="text-xs font-medium hover:underline" style="color: var(--vc-ink);">
                                        View
                                    </a>
                                </td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="7" class="py-12 text-center text-xs" style="color: var(--vc-ink-muted);">
                                    No diagnostic logs recorded yet.
                                </td>
                            </tr>
                        @endforelse
                    </tbody>
                </table>
            </div>

            @if(method_exists($diagnostics, 'hasPages') && $diagnostics->hasPages())
                <div class="px-5 py-3.5 border-t" style="border-color: var(--vc-border);">
                    {{ $diagnostics->links() }}
                </div>
            @endif
        </div>

    </div>
</x-admin-layout>
