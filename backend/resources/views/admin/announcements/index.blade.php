<x-admin-layout>
    <x-slot name="header">Announcements</x-slot>

    <div class="space-y-8">

        <!-- Composer -->
        <form method="POST" action="{{ route('admin.announcements.store') }}" class="vc-surface p-6 space-y-4" x-data="{ audience: @js(old('audience', 'all')) }">
            @csrf
            <h2 class="text-sm font-semibold" style="color: var(--vc-ink);">Schedule announcement</h2>

            <div class="grid gap-3.5 sm:grid-cols-2">
                <label class="block text-xs" style="color: var(--vc-ink-muted);">
                    Title
                    <input name="title" required maxlength="160" value="{{ old('title') }}" placeholder="Announcement title"
                        class="vc-input mt-1.5 w-full px-3.5 py-2">
                </label>
                <label class="block text-xs" style="color: var(--vc-ink-muted);">
                    Audience
                    <select name="audience" required x-model="audience" class="vc-input mt-1.5 w-full px-3 py-2">
                        <option value="all">All active accounts</option>
                        <option value="free">Free accounts</option>
                        <option value="premium">Active Premium accounts</option>
                        <option value="selected">Selected accounts</option>
                    </select>
                </label>

                <label x-cloak x-show="audience === 'selected'" class="block text-xs sm:col-span-2" style="color: var(--vc-ink-muted);">
                    Select active users
                    <select name="recipient_user_ids[]" multiple size="6" x-bind:required="audience === 'selected'" class="vc-input mt-1.5 w-full px-3 py-2">
                        @foreach($activeUsers as $activeUser)
                            <option value="{{ $activeUser->id }}" @selected(in_array($activeUser->id, (array) old('recipient_user_ids', [])))>{{ $activeUser->name }} ({{ $activeUser->email }})</option>
                        @endforeach
                    </select>
                    <span class="mt-1 block text-[11px]" style="color: var(--vc-ink-muted);">Delivered only to active accounts with in-app notifications enabled.</span>
                </label>

                <label class="block text-xs" style="color: var(--vc-ink-muted);">
                    Schedule time
                    <input type="datetime-local" name="scheduled_at" required value="{{ old('scheduled_at') }}" class="vc-input mt-1.5 w-full px-3 py-2">
                </label>
                <label class="block text-xs" style="color: var(--vc-ink-muted);">
                    Expiry time (optional)
                    <input type="datetime-local" name="expires_at" value="{{ old('expires_at') }}" class="vc-input mt-1.5 w-full px-3 py-2">
                </label>
            </div>

            <label class="block text-xs" style="color: var(--vc-ink-muted);">
                Message
                <textarea name="body" required maxlength="5000" rows="3" placeholder="Write announcement details..." class="vc-input mt-1.5 w-full px-3.5 py-2.5">{{ old('body') }}</textarea>
            </label>

            <div class="pt-1">
                <button type="submit" class="vc-btn-primary px-5 py-2.5 text-xs cursor-pointer">Save schedule</button>
            </div>
        </form>

        <!-- Announcements History List -->
        <section class="vc-surface overflow-hidden">
            <div class="px-6 py-4 border-b flex items-center justify-between" style="border-color: var(--vc-border);">
                <h2 class="text-sm font-semibold" style="color: var(--vc-ink);">History</h2>
                <span class="text-xs tabular-nums" style="color: var(--vc-ink-muted);">{{ number_format($announcements->total()) }} total</span>
            </div>

            <div class="divide-y" style="border-color: var(--vc-border);">
                @forelse($announcements as $announcement)
                    @php
                        $statusColor = match($announcement->status) {
                            'published' => 'var(--vc-success)',
                            'scheduled' => 'var(--vc-warning)',
                            default => 'var(--vc-ink-muted)',
                        };
                    @endphp
                    <article class="px-6 py-4 space-y-1.5" style="border-color: var(--vc-border);">
                        <div class="flex flex-wrap items-baseline justify-between gap-2">
                            <h3 class="text-sm font-semibold" style="color: var(--vc-ink);">{{ $announcement->title }}</h3>
                            <span class="vc-dot" style="color: {{ $statusColor }};">{{ ucfirst($announcement->status) }}</span>
                        </div>
                        <p class="whitespace-pre-wrap text-xs leading-relaxed" style="color: var(--vc-ink-soft);">{{ $announcement->body }}</p>
                        <p class="pt-1 text-[11px]" style="color: var(--vc-ink-muted);">
                            {{ $announcement->audience === 'selected' ? 'Selected (' . $announcement->recipients_count . ')' : ucfirst($announcement->audience) }}
                            &middot; {{ $announcement->scheduled_at?->timezone(config('app.admin_timezone'))->format('M d, Y h:i A') }}
                            @if($announcement->expires_at)
                                &middot; Expires {{ $announcement->expires_at->timezone(config('app.admin_timezone'))->format('M d, Y h:i A') }}
                            @endif
                            &middot; {{ $announcement->createdBy?->name ?? 'Admin' }}
                        </p>
                    </article>
                @empty
                    <div class="py-12 text-center text-xs" style="color: var(--vc-ink-muted);">
                        No announcements scheduled yet.
                    </div>
                @endforelse
            </div>

            <x-admin-pagination :paginator="$announcements" :insideCard="true" />
        </section>

    </div>
</x-admin-layout>
