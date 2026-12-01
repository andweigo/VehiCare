<x-admin-layout>
    <x-slot name="header">Vehicles</x-slot>

    <div class="space-y-6">

        <!-- Open 3-Column Metric Strip -->
        <section class="vc-surface grid grid-cols-3 divide-x overflow-hidden" style="border-color: var(--vc-border);">
            <div class="p-5" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Total fleet</p>
                <p class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($totalVehicles) }}</p>
            </div>
            <div class="p-5" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Preset catalog</p>
                <p class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($taxonomyVehiclesCount) }}</p>
            </div>
            <div class="p-5" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Custom added</p>
                <p class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-warning);">{{ number_format($customVehiclesCount) }}</p>
            </div>
        </section>

        <!-- Inline Filter Bar -->
        <form method="GET" action="{{ route('admin.vehicles.index') }}" class="flex flex-wrap items-center gap-2.5">
            <input type="search" name="search" value="{{ request('search') }}" placeholder="Search brand, model, VIN..."
                class="vc-input flex-1 min-w-[200px] px-3.5 py-2" />
            <select name="source" class="vc-input px-3 py-2">
                <option value="">All sources</option>
                <option value="taxonomy" {{ request('source') === 'taxonomy' ? 'selected' : '' }}>Preset</option>
                <option value="custom" {{ request('source') === 'custom' ? 'selected' : '' }}>Custom</option>
            </select>
            <select name="type" class="vc-input px-3 py-2">
                <option value="">All types</option>
                @foreach($vehicleTypes as $vt)
                    <option value="{{ $vt->id }}" {{ request('type') == $vt->id ? 'selected' : '' }}>{{ $vt->name }}</option>
                @endforeach
            </select>
            <select name="status" class="vc-input px-3 py-2">
                <option value="">All statuses</option>
                <option value="active" {{ request('status') === 'active' ? 'selected' : '' }}>Active</option>
                <option value="archived" {{ request('status') === 'archived' ? 'selected' : '' }}>Archived</option>
            </select>
            <button type="submit" class="vc-btn-primary px-4 py-2 text-xs cursor-pointer">Filter</button>
            @if(request()->anyFilled(['search', 'source', 'type', 'status']))
                <a href="{{ route('admin.vehicles.index') }}" class="vc-btn-ghost px-3 py-2 text-xs">Reset</a>
            @endif
        </form>

        <!-- Vehicles Table -->
        <div class="vc-surface overflow-hidden">
            <div class="overflow-x-auto">
                <table class="vc-table">
                    <thead>
                        <tr>
                            <th>Vehicle</th>
                            <th>Source</th>
                            <th>Type</th>
                            <th>Year</th>
                            <th>Status</th>
                            <th class="text-right"></th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($vehicles as $v)
                            @php
                                $isCustom = !empty($v->custom_brand) || !empty($v->custom_model) || !empty($v->custom_year);
                                $typeName = $v->vehicleType?->name ?? 'Vehicle';
                                $brandName = $v->vehicleBrand?->name ?? $v->custom_brand ?? 'Unspecified';
                                $modelName = $v->vehicleModel?->name ?? $v->custom_model ?? $v->model_number ?? '';
                                $yearName = $v->vehicleYear?->year ?? $v->custom_year ?? '—';
                            @endphp
                            <tr>
                                <td>
                                    <div class="flex items-center gap-3">
                                        <x-vehicle-type-icon :type="$typeName" class="h-4 w-4 shrink-0" style="color: var(--vc-accent);" />
                                        <div>
                                            <p class="font-semibold" style="color: var(--vc-ink);">{{ $brandName }} {{ $modelName }}</p>
                                            <p class="text-[11px]" style="color: var(--vc-ink-muted);">#{{ $v->id }}@if($v->model_number) &middot; {{ $v->model_number }}@endif</p>
                                        </div>
                                    </div>
                                </td>
                                <td class="text-xs font-medium" style="color: {{ $isCustom ? 'var(--vc-warning)' : 'var(--vc-ink-soft)' }};">
                                    {{ $isCustom ? 'Custom' : 'Preset' }}
                                </td>
                                <td class="text-xs">{{ $typeName }}</td>
                                <td class="font-mono text-xs tabular-nums">{{ $yearName }}</td>
                                <td class="whitespace-nowrap">
                                    @if($v->archived_at)
                                        <span class="vc-dot" style="color: var(--vc-ink-muted);">Archived</span>
                                    @else
                                        <span class="vc-dot" style="color: var(--vc-success);">Active</span>
                                    @endif
                                </td>
                                <td class="text-right whitespace-nowrap">
                                    <a href="{{ route('admin.vehicles.show', $v->id) }}" class="text-xs font-medium hover:underline" style="color: var(--vc-ink);">
                                        View
                                    </a>
                                </td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="6" class="py-12 text-center text-xs" style="color: var(--vc-ink-muted);">
                                    No vehicles found.
                                </td>
                            </tr>
                        @endforelse
                    </tbody>
                </table>
            </div>

            @if($vehicles->hasPages())
                <div class="px-5 py-3.5 border-t" style="border-color: var(--vc-border);">
                    {{ $vehicles->links() }}
                </div>
            @endif
        </div>

    </div>
</x-admin-layout>
