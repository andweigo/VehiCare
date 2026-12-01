<x-admin-layout>
    <x-slot name="header">Admins</x-slot>

    <div class="space-y-6">

        <div class="flex justify-end">
            <a href="{{ route('admin.admins.create') }}" class="vc-btn-primary px-4 py-2 text-xs">
                + Add admin
            </a>
        </div>

        <div class="vc-surface overflow-hidden">
            <div class="overflow-x-auto">
                <table class="vc-table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Role</th>
                            <th>Status</th>
                            <th>Created</th>
                            <th class="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach($admins as $admin)
                            <tr>
                                <td>
                                    <p class="font-semibold" style="color: var(--vc-ink);">{{ $admin->name }}</p>
                                    <p class="text-[11px]" style="color: var(--vc-ink-muted);">{{ $admin->email }}</p>
                                </td>
                                <td class="capitalize text-xs">{{ $admin->role }}</td>
                                <td>
                                    @if($admin->is_active)
                                        <span class="vc-dot" style="color: var(--vc-success);">Active</span>
                                    @else
                                        <span class="vc-dot" style="color: var(--vc-danger);">Disabled</span>
                                    @endif
                                </td>
                                <td class="text-xs" style="color: var(--vc-ink-muted);">{{ optional($admin->created_at)->timezone(config('app.admin_timezone'))->format('M d, Y') ?? '—' }}</td>
                                <td class="text-right whitespace-nowrap space-x-3">
                                    <form action="{{ route('admin.admins.toggle', $admin->id) }}" method="POST" class="inline" onsubmit="{{ $admin->is_active ? "return confirm('Disable this administrator account?');" : '' }}">
                                        @csrf
                                        <button type="submit" class="text-xs font-medium hover:underline cursor-pointer" style="color: var(--vc-ink);">
                                            {{ $admin->is_active ? 'Disable' : 'Enable' }}
                                        </button>
                                    </form>
                                    <form action="{{ route('admin.admins.destroy', $admin->id) }}" method="POST" class="inline" onsubmit="return confirm('Delete administrator {{ $admin->name }}?');">
                                        @csrf
                                        @method('DELETE')
                                        <button type="submit" class="text-xs font-medium hover:underline cursor-pointer" style="color: var(--vc-danger);">
                                            Delete
                                        </button>
                                    </form>
                                </td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            </div>

            @if($admins->hasPages())
                <div class="px-5 py-3.5 border-t" style="border-color: var(--vc-border);">
                    {{ $admins->links() }}
                </div>
            @endif
        </div>

    </div>
</x-admin-layout>
