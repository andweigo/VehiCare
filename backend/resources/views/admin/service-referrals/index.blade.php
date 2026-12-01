<x-admin-layout>
    <x-slot name="header">Service referrals</x-slot>

    <div class="vc-surface overflow-hidden">
        <div class="overflow-x-auto">
            <table class="vc-table">
                <thead>
                    <tr>
                        <th>User</th>
                        <th>Vehicle</th>
                        <th>Issue</th>
                        <th>Shop</th>
                        <th>Status</th>
                        <th>Date</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($referrals as $ref)
                        @php
                            $vehicle = $ref->diagnostic?->vehicle;
                            $vehicleName = $vehicle
                                ? trim(($vehicle->vehicleBrand?->name ?? $vehicle->custom_brand ?? '') . ' ' . ($vehicle->vehicleModel?->name ?? $vehicle->custom_model ?? ''))
                                : 'Unlinked';
                            $issue = $ref->diagnostic?->summary ?? $ref->diagnostic?->symptoms ?? $ref->notes ?? '—';
                        @endphp
                        <tr>
                            <td class="font-medium whitespace-nowrap" style="color: var(--vc-ink);">{{ $ref->user?->name ?? 'Former user' }}</td>
                            <td class="whitespace-nowrap">{{ $vehicleName }}</td>
                            <td class="max-w-xs truncate">{{ \Illuminate\Support\Str::limit($issue, 90) }}</td>
                            <td class="whitespace-nowrap" style="color: var(--vc-ink);">{{ $ref->shop_name ?: ($ref->repairShop?->name ?? 'Unavailable') }}</td>
                            <td class="whitespace-nowrap">
                                <span class="vc-dot capitalize" style="color: var(--vc-warning);">{{ strtolower($ref->status ?? 'pending') }}</span>
                            </td>
                            <td class="text-xs whitespace-nowrap" style="color: var(--vc-ink-muted);">{{ $ref->created_at?->format('M d, Y') ?? '—' }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="6" class="py-12 text-center text-xs" style="color: var(--vc-ink-muted);">
                                No service referrals yet.
                            </td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        </div>

        <x-admin-pagination :paginator="$referrals" :insideCard="true" />
    </div>
</x-admin-layout>
