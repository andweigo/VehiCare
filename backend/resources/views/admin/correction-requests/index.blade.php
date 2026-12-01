<x-admin-layout>
    <x-slot name="header">Correction requests</x-slot>

    <div class="vc-surface overflow-hidden">
        <div class="overflow-x-auto">
            <table class="vc-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>User</th>
                        <th>Vehicle</th>
                        <th>Status</th>
                        <th>Submitted</th>
                        <th class="text-right"></th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($requests as $req)
                        <tr>
                            <td class="font-mono text-xs" style="color: var(--vc-ink);">#{{ $req->id }}</td>
                            <td class="font-medium" style="color: var(--vc-ink);">{{ $req->user->name ?? 'User #'.$req->user_id }}</td>
                            <td>{{ optional($req->vehicle->vehicleBrand)->name ?? $req->vehicle->custom_brand ?? 'Vehicle #'.$req->vehicle_id }}</td>
                            <td>
                                @if($req->status === 'pending')
                                    <span class="vc-dot" style="color: var(--vc-warning);">Pending</span>
                                @elseif($req->status === 'approved')
                                    <span class="vc-dot" style="color: var(--vc-success);">Approved</span>
                                @else
                                    <span class="vc-dot" style="color: var(--vc-danger);">Rejected</span>
                                @endif
                            </td>
                            <td class="text-xs" style="color: var(--vc-ink-muted);">{{ optional($req->submitted_at)->format('M d, Y') ?? '—' }}</td>
                            <td class="text-right">
                                <a href="{{ route('admin.correction-requests.show', $req->id) }}" class="text-xs font-medium hover:underline" style="color: var(--vc-ink);">
                                    Review
                                </a>
                            </td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="6" class="py-12 text-center text-xs" style="color: var(--vc-ink-muted);">
                                No correction requests.
                            </td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        </div>

        <x-admin-pagination :paginator="$requests" :insideCard="true" />
    </div>
</x-admin-layout>
