<x-admin-layout>
    <x-slot name="header">Feedback</x-slot>

    <div class="space-y-6">

        <form method="GET" class="flex flex-wrap items-center gap-2.5">
            <select name="status" class="vc-input px-3 py-2">
                <option value="">All statuses</option>
                @foreach(['new', 'reviewing', 'resolved', 'dismissed'] as $status)
                    <option value="{{ $status }}" @selected(request('status') === $status)>{{ ucfirst($status) }}</option>
                @endforeach
            </select>
            <select name="category" class="vc-input px-3 py-2">
                <option value="">All categories</option>
                @foreach(['general', 'feature', 'accuracy', 'usability', 'performance', 'other'] as $category)
                    <option value="{{ $category }}" @selected(request('category') === $category)>{{ ucfirst($category) }}</option>
                @endforeach
            </select>
            <button type="submit" class="vc-btn-primary px-4 py-2 text-xs cursor-pointer">Filter</button>
            @if(request()->anyFilled(['status', 'category']))
                <a href="{{ route('admin.feedback.index') }}" class="vc-btn-ghost px-3 py-2 text-xs">Reset</a>
            @endif
        </form>

        <section class="vc-surface overflow-hidden">
            <div class="divide-y" style="border-color: var(--vc-border);">
                @forelse($feedback as $item)
                    @php
                        $statusColor = match($item->status) {
                            'resolved' => 'var(--vc-success)',
                            'reviewing' => 'var(--vc-warning)',
                            'new' => 'var(--vc-accent-ink)',
                            default => 'var(--vc-ink-muted)',
                        };
                    @endphp
                    <article class="p-6 space-y-3" style="border-color: var(--vc-border);">
                        <div class="flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                                <h2 class="text-sm font-semibold" style="color: var(--vc-ink);">{{ $item->subject }}</h2>
                                <p class="mt-0.5 text-[11px]" style="color: var(--vc-ink-muted);">
                                    {{ ucfirst($item->category) }}
                                    &middot; {{ $item->rating ? "{$item->rating}/5" : 'No rating' }}
                                    &middot; {{ $item->user?->name ?? 'Guest' }}
                                    @if($item->contact_email) &middot; {{ $item->contact_email }} @endif
                                    &middot; {{ $item->created_at?->timezone(config('app.admin_timezone'))->format('M d, Y h:i A') }}
                                </p>
                            </div>
                            <span class="vc-dot" style="color: {{ $statusColor }};">{{ ucfirst($item->status) }}</span>
                        </div>

                        <p class="whitespace-pre-wrap text-xs leading-relaxed" style="color: var(--vc-ink-soft);">{{ $item->message }}</p>

                        <form method="POST" action="{{ route('admin.feedback.update', $item) }}" class="pt-1 grid gap-2.5 sm:grid-cols-[160px_1fr_auto]">
                            @csrf
                            @method('PUT')
                            <select name="status" required class="vc-input px-3 py-2 text-xs">
                                @foreach(['new', 'reviewing', 'resolved', 'dismissed'] as $status)
                                    <option value="{{ $status }}" @selected($item->status === $status)>{{ ucfirst($status) }}</option>
                                @endforeach
                            </select>
                            <input name="admin_notes" value="{{ $item->admin_notes }}" maxlength="5000" placeholder="Internal review note..." class="vc-input px-3 py-2 text-xs">
                            <button type="submit" class="vc-btn-primary px-4 py-2 text-xs cursor-pointer">Save</button>
                        </form>
                    </article>
                @empty
                    <div class="py-12 text-center text-xs" style="color: var(--vc-ink-muted);">
                        No feedback submissions found.
                    </div>
                @endforelse
            </div>

            <x-admin-pagination :paginator="$feedback" :insideCard="true" />
        </section>

    </div>
</x-admin-layout>
