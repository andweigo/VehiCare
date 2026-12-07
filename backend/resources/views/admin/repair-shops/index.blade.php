<x-admin-layout>
    <x-slot name="header">Repair shops</x-slot>

    <div class="space-y-6">

        <!-- Inline Filter + Primary Action Bar -->
        <div class="flex flex-wrap items-center justify-between gap-3">
            <form method="GET" action="{{ route('admin.repair-shops.index') }}" class="flex flex-wrap items-center gap-2.5 flex-1">
                <input type="text" name="search" value="{{ request('search') }}" placeholder="Search name or address..."
                    class="vc-input flex-1 min-w-[200px] px-3.5 py-2">
                <select name="category" class="vc-input px-3 py-2">
                    <option value="">All categories</option>
                    <option value="car" {{ request('category') == 'car' ? 'selected' : '' }}>Car</option>
                    <option value="motorcycle" {{ request('category') == 'motorcycle' ? 'selected' : '' }}>Motorcycle</option>
                    <option value="bicycle" {{ request('category') == 'bicycle' ? 'selected' : '' }}>Bicycle</option>
                    <option value="all" {{ request('category') == 'all' ? 'selected' : '' }}>All types</option>
                </select>
                <select name="status" class="vc-input px-3 py-2">
                    <option value="">All statuses</option>
                    <option value="1" {{ request('status') === '1' ? 'selected' : '' }}>Active</option>
                    <option value="0" {{ request('status') === '0' ? 'selected' : '' }}>Inactive</option>
                </select>
                <button type="submit" class="vc-input px-3.5 py-2 font-medium cursor-pointer hover:border-[var(--vc-accent)]">Filter</button>
                @if(request()->anyFilled(['search', 'category', 'status']))
                    <a href="{{ route('admin.repair-shops.index') }}" class="vc-btn-ghost px-3 py-2 text-xs">Reset</a>
                @endif
            </form>

            <a href="{{ route('admin.repair-shops.create') }}" class="vc-btn-primary px-4 py-2 text-xs shrink-0">
                + Add shop
            </a>
        </div>

        <!-- Shops Table -->
        <div class="vc-surface overflow-hidden">
            <div class="overflow-x-auto">
                <table class="vc-table">
                    <thead>
                        <tr>
                            <th>Shop</th>
                            <th>Category</th>
                            <th>Coordinates</th>
                            <th>Contact</th>
                            <th>Status</th>
                            <th class="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($shops as $shop)
                            <tr>
                                <td>
                                    <p class="font-semibold" style="color: var(--vc-ink);">{{ $shop->name }}</p>
                                    <p class="text-[11px] max-w-xs truncate" style="color: var(--vc-ink-muted);" title="{{ $shop->address }}">{{ $shop->address }}</p>
                                </td>
                                <td class="capitalize text-xs">{{ $shop->vehicle_category ?? $shop->type ?? 'General' }}</td>
                                <td class="font-mono text-[11px] whitespace-nowrap">
                                    {{ number_format($shop->latitude, 5) }}, {{ number_format($shop->longitude, 5) }}
                                </td>
                                <td class="text-xs whitespace-nowrap">{{ $shop->contact_number ?? $shop->phone_number ?? '—' }}</td>
                                <td class="whitespace-nowrap">
                                    @if($shop->is_active)
                                        <span class="vc-dot" style="color: var(--vc-success);">Active</span>
                                    @else
                                        <span class="vc-dot" style="color: var(--vc-ink-muted);">Inactive</span>
                                    @endif
                                </td>
                                <td class="text-right whitespace-nowrap space-x-3">
                                    <a href="{{ route('admin.repair-shops.edit', $shop->id) }}" class="text-xs font-medium hover:underline" style="color: var(--vc-ink);">Edit</a>
                                    <form action="{{ route('admin.repair-shops.toggle', $shop->id) }}" method="POST" class="inline">
                                        @csrf
                                        <button type="submit" class="text-xs font-medium hover:underline cursor-pointer" style="color: {{ $shop->is_active ? 'var(--vc-warning)' : 'var(--vc-success)' }};">
                                            {{ $shop->is_active ? 'Deactivate' : 'Activate' }}
                                        </button>
                                    </form>
                                    <form action="{{ route('admin.repair-shops.destroy', $shop->id) }}" method="POST" class="inline"
                                          data-confirm="Delete this repair shop?"
                                          data-confirm-title="Delete repair shop"
                                          data-confirm-label="Delete"
                                          data-confirm-tone="danger">
                                        @csrf
                                        @method('DELETE')
                                        <button type="submit" class="text-xs font-medium hover:underline cursor-pointer" style="color: var(--vc-danger);">Delete</button>
                                    </form>
                                </td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="6" class="py-12 text-center text-xs" style="color: var(--vc-ink-muted);">
                                    No repair shops listed yet.
                                </td>
                            </tr>
                        @endforelse
                    </tbody>
                </table>
            </div>

            <x-admin-pagination :paginator="$shops" :insideCard="true" />
        </div>

    </div>
</x-admin-layout>
