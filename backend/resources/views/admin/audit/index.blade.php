<x-admin-layout>
    <x-slot name="header">Audit log</x-slot>

    <div class="space-y-6">

        <form method="GET" class="flex flex-wrap items-center gap-2.5">
            <select name="action" class="vc-input px-3 py-2">
                <option value="">All actions</option>
                @foreach($actions as $action)
                    <option value="{{ $action }}" @selected(request('action') === $action)>{{ str_replace('_', ' ', ucfirst($action)) }}</option>
                @endforeach
            </select>
            <select name="subject_type" class="vc-input px-3 py-2">
                <option value="">All subjects</option>
                @foreach(['user', 'admin', 'payment', 'subscription', 'vehicle', 'repair_shop'] as $type)
                    <option value="{{ $type }}" @selected(request('subject_type') === $type)>{{ ucfirst(str_replace('_', ' ', $type)) }}</option>
                @endforeach
            </select>
            <button type="submit" class="vc-btn-primary px-4 py-2 text-xs cursor-pointer">Filter</button>
            @if(request()->anyFilled(['action', 'subject_type']))
                <a href="{{ route('admin.audit.index') }}" class="vc-btn-ghost px-3 py-2 text-xs">Reset</a>
            @endif
        </form>

        <div class="vc-surface overflow-hidden">
            <div class="overflow-x-auto">
                <table class="vc-table">
                    <thead>
                        <tr>
                            <th>When</th>
                            <th>Admin</th>
                            <th>Action</th>
                            <th>Subject</th>
                            <th>Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($audits as $audit)
                            <tr>
                                <td class="text-xs whitespace-nowrap" style="color: var(--vc-ink-muted);">{{ $audit->created_at?->timezone(config('app.admin_timezone'))->format('M d, Y h:i A') }}</td>
                                <td class="font-medium whitespace-nowrap" style="color: var(--vc-ink);">{{ $audit->admin_name }}</td>
                                <td class="whitespace-nowrap">{{ str_replace('_', ' ', ucfirst($audit->action)) }}</td>
                                <td class="whitespace-nowrap">{{ ucfirst(str_replace('_', ' ', $audit->subject_type)) }} #{{ $audit->subject_id }}</td>
                                <td class="text-xs">{{ collect($audit->metadata ?? [])->map(fn ($value, $key) => "{$key}: {$value}")->implode(' · ') ?: '—' }}</td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="5" class="py-12 text-center text-xs" style="color: var(--vc-ink-muted);">No audit records found.</td>
                            </tr>
                        @endforelse
                    </tbody>
                </table>
            </div>

            <x-admin-pagination :paginator="$audits" :insideCard="true" />
        </div>

    </div>
</x-admin-layout>
