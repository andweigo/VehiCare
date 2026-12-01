<x-admin-layout>
    <x-slot name="header">Activity</x-slot>

    <section class="vc-surface overflow-hidden">
        <div class="divide-y" style="border-color: var(--vc-border);">
            @forelse($notifications as $notification)
                @php($data = $notification->data)
                <article class="px-6 py-4 flex flex-wrap items-start justify-between gap-4" style="border-color: var(--vc-border); background-color: {{ $notification->read_at ? 'transparent' : 'var(--vc-hover)' }};">
                    <div class="space-y-1">
                        <div class="flex items-center gap-2">
                            @unless($notification->read_at)
                                <span class="h-1.5 w-1.5 rounded-full shrink-0" style="background-color: var(--vc-accent);"></span>
                            @endunless
                            <h2 class="text-sm font-semibold" style="color: var(--vc-ink);">{{ $data['title'] ?? 'Admin activity' }}</h2>
                        </div>
                        <p class="text-xs" style="color: var(--vc-ink-soft);">{{ $data['message'] ?? '' }}</p>
                        <p class="text-[11px]" style="color: var(--vc-ink-muted);">{{ $notification->created_at?->timezone(config('app.admin_timezone'))->format('M d, Y h:i A') }}</p>
                    </div>
                    @unless($notification->read_at)
                        <form method="POST" action="{{ route('admin.notifications.read', $notification->id) }}">
                            @csrf
                            <button type="submit" class="text-xs font-medium hover:underline cursor-pointer" style="color: var(--vc-accent-ink);">Mark read</button>
                        </form>
                    @endunless
                </article>
            @empty
                <div class="py-12 text-center text-xs" style="color: var(--vc-ink-muted);">
                    No activity notifications.
                </div>
            @endforelse
        </div>

        <x-admin-pagination :paginator="$notifications" :insideCard="true" />
    </section>
</x-admin-layout>
