<x-admin-layout>
    <x-slot name="header">Users</x-slot>

    <div class="space-y-6">

        <!-- Inline Filter Bar -->
        <form method="GET" action="{{ route('admin.users.index') }}" class="flex flex-wrap items-center gap-2.5">
            <input type="search" name="search" value="{{ request('search') }}" placeholder="Search name or email..."
                class="vc-input flex-1 min-w-[200px] px-3.5 py-2" />
            <select name="subscription" class="vc-input px-3 py-2">
                <option value="">All plans</option>
                <option value="free" {{ request('subscription') === 'free' ? 'selected' : '' }}>Free</option>
                <option value="premium" {{ request('subscription') === 'premium' ? 'selected' : '' }}>Premium</option>
            </select>
            <select name="status" class="vc-input px-3 py-2">
                <option value="">All statuses</option>
                <option value="active" {{ request('status') === 'active' ? 'selected' : '' }}>Active</option>
                <option value="disabled" {{ request('status') === 'disabled' ? 'selected' : '' }}>Disabled</option>
            </select>
            <button type="submit" class="vc-btn-primary px-4 py-2 text-xs cursor-pointer">Filter</button>
            @if(request()->anyFilled(['search', 'subscription', 'status']))
                <a href="{{ route('admin.users.index') }}" class="vc-btn-ghost px-3 py-2 text-xs">Reset</a>
            @endif
            <span class="ml-auto text-xs tabular-nums" style="color: var(--vc-ink-muted);">{{ number_format($users->total()) }} total</span>
        </form>

        <!-- Users Table -->
        <div class="vc-surface overflow-hidden">
            <div class="overflow-x-auto">
                <table class="vc-table">
                    <thead>
                        <tr>
                            <th>User</th>
                            <th>Role</th>
                            <th>Plan</th>
                            <th>Vehicles</th>
                            <th>Status</th>
                            <th class="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($users as $user)
                            @php
                                $vehicleAllowance = $user->subscription_plan === App\Models\User::SUBSCRIPTION_PREMIUM
                                    ? App\Models\User::VEHICLE_LIMIT_PREMIUM
                                    : App\Models\User::VEHICLE_LIMIT_FREE;
                            @endphp
                            <tr>
                                <td>
                                    <p class="font-semibold" style="color: var(--vc-ink);">{{ $user->name }}</p>
                                    <p class="text-[11px]" style="color: var(--vc-ink-muted);">{{ $user->email }}</p>
                                </td>
                                <td class="capitalize text-xs">{{ $user->role }}</td>
                                <td>
                                    <span class="text-xs font-medium" style="color: {{ $user->subscription_plan === 'premium' ? 'var(--vc-accent-ink)' : 'var(--vc-ink-soft)' }};">
                                        {{ $user->subscription_plan === 'premium' ? 'Premium' : 'Free' }}
                                    </span>
                                </td>
                                <td class="tabular-nums text-xs" style="color: var(--vc-ink);">
                                    {{ $user->active_vehicles_count }} / {{ $user->vehicles_count }}
                                    @if($user->active_vehicles_count > $vehicleAllowance)
                                        <span class="ml-1 text-[11px] font-medium" style="color: var(--vc-warning);">&middot; over limit</span>
                                    @endif
                                </td>
                                <td>
                                    @if($user->is_active)
                                        <span class="vc-dot" style="color: var(--vc-success);">Active</span>
                                    @else
                                        <span class="vc-dot" style="color: var(--vc-danger);">Disabled</span>
                                    @endif
                                </td>
                                <td class="text-right whitespace-nowrap space-x-3">
                                    <a href="{{ route('admin.users.show', $user->id) }}" class="text-xs font-medium hover:underline" style="color: var(--vc-ink);">View</a>
                                    <form action="{{ route('admin.users.toggle', $user->id) }}" method="POST" class="inline">
                                        @csrf
                                        <button type="submit" class="text-xs font-medium hover:underline cursor-pointer" style="color: var(--vc-warning);">
                                            {{ $user->is_active ? 'Suspend' : 'Activate' }}
                                        </button>
                                    </form>
                                    <form action="{{ route('admin.users.destroy', $user->id) }}" method="POST" class="inline"
                                          data-confirm="Delete user {{ $user->name }}? This cannot be undone."
                                          data-confirm-title="Delete user"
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
                                    No users found.
                                </td>
                            </tr>
                        @endforelse
                    </tbody>
                </table>
            </div>

            <x-admin-pagination :paginator="$users" :insideCard="true" />
        </div>

    </div>
</x-admin-layout>
