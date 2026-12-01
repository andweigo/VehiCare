<x-admin-layout>
    <x-slot name="header">Repair assistance</x-slot>

    <div class="vc-surface overflow-hidden">
        <div class="overflow-x-auto">
            <table class="vc-table">
                <thead>
                    <tr>
                        <th>Vehicle</th>
                        <th>User</th>
                        <th>Diagnostic</th>
                        <th>Severity</th>
                        <th>Recommendation</th>
                        <th>Date</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($assistanceItems as $item)
                        @php
                            $vehicle = $item->vehicle;
                            $vehicleName = $vehicle
                                ? trim(($vehicle->custom_brand ?: ($vehicle->vehicleBrand?->name ?? '')) . ' ' . ($vehicle->custom_model ?: ($vehicle->vehicleModel?->name ?? '')) . ' ' . ($vehicle->custom_year ?: ($vehicle->vehicleYear?->year ?? '')))
                                : 'Unlinked';
                            $repairGuidance = $item->repair_guidance;
                            $recommendation = is_array($repairGuidance)
                                ? ($repairGuidance['summary'] ?? $repairGuidance['recommendation'] ?? $item->professional_help_reason ?? 'Review details')
                                : ($item->professional_help_reason ?: 'Review details');
                            $sev = strtoupper($item->severity ?? 'LOW');
                            $sevColor = match($sev) {
                                'CRITICAL' => 'var(--vc-danger)',
                                'HIGH' => 'var(--vc-accent-ink)',
                                'MODERATE' => 'var(--vc-warning)',
                                default => 'var(--vc-success)',
                            };
                        @endphp
                        <tr>
                            <td class="font-medium whitespace-nowrap" style="color: var(--vc-ink);">{{ $vehicleName }}</td>
                            <td class="whitespace-nowrap">{{ $item->user?->name ?? 'Guest' }}</td>
                            <td class="max-w-xs truncate">{{ $item->summary ?: $item->symptoms }}</td>
                            <td class="whitespace-nowrap">
                                <span class="vc-dot" style="color: {{ $sevColor }};">{{ ucfirst(strtolower($sev)) }}</span>
                            </td>
                            <td class="max-w-xs truncate" style="color: var(--vc-ink);">{{ $recommendation }}</td>
                            <td class="whitespace-nowrap text-xs">
                                <a href="{{ route('admin.diagnostics.show', $item->id) }}" class="font-mono hover:underline" style="color: var(--vc-accent-ink);">#{{ $item->id }}</a>
                                <span class="block text-[11px]" style="color: var(--vc-ink-muted);">{{ $item->created_at?->format('M d, Y') }}</span>
                            </td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="6" class="py-12 text-center text-xs" style="color: var(--vc-ink-muted);">
                                No repair assistance items yet.
                            </td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        </div>

        <x-admin-pagination :paginator="$assistanceItems" :insideCard="true" />
    </div>
</x-admin-layout>
