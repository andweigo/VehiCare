<x-admin-layout>
    <x-slot name="header">Settings</x-slot>

    <div class="space-y-8 max-w-3xl">

        <!-- Appearance Row (Mobile Profile-style Hairline List) -->
        <section class="vc-surface divide-y overflow-hidden" style="border-color: var(--vc-border);">
            <button type="button" data-vc-theme-toggle class="w-full flex items-center justify-between px-6 py-4 text-left transition-colors hover:bg-[var(--vc-hover)] cursor-pointer">
                <div>
                    <p class="text-sm font-medium" style="color: var(--vc-ink);">Appearance</p>
                    <p class="text-xs mt-0.5" style="color: var(--vc-ink-muted);">Switch between Light and Dark mode</p>
                </div>
                <span class="text-xs font-medium" style="color: var(--vc-ink-soft);">
                    <span data-vc-theme-current>Light</span> &rsaquo;
                </span>
            </button>
            <div class="flex items-center justify-between px-6 py-4" style="border-color: var(--vc-border);">
                <div>
                    <p class="text-sm font-medium" style="color: var(--vc-ink);">Data synchronization</p>
                    <p class="text-xs mt-0.5" style="color: var(--vc-ink-muted);">Direct backend database queries</p>
                </div>
                <span class="vc-dot" style="color: var(--vc-success);">Live</span>
            </div>
        </section>

        <!-- AI Usage & Media Limits -->
        <section class="vc-surface p-6 space-y-6">
            <div>
                <h2 class="text-sm font-semibold" style="color: var(--vc-ink);">AI usage &amp; media limits</h2>
                <p class="text-xs mt-0.5" style="color: var(--vc-ink-muted);">Bounded to protect service capacity and API upload ceilings.</p>
            </div>

            <form method="POST" action="{{ route('admin.settings.ai-limits.update') }}" class="space-y-6">
                @csrf
                @method('PUT')

                @foreach(['guest' => 'Guest', 'free' => 'Free', 'premium' => 'Premium'] as $plan => $label)
                    <fieldset class="space-y-3 pb-6 border-b last:border-b-0 last:pb-0" style="border-color: var(--vc-border);">
                        <legend class="text-xs font-semibold" style="color: var(--vc-ink);">{{ $label }}</legend>
                        <div class="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                            @foreach([
                                'limit' => ['Consultation limit', 1, $plan === 'guest' ? 20 : ($plan === 'free' ? 100 : 500)],
                                'max_image_mb' => ['Max image (MB)', 1, 15],
                                'max_video_mb' => ['Max video (MB)', 1, 30],
                                'max_audio_mb' => ['Max audio (MB)', 1, 10],
                                'max_video_sec' => ['Max video (sec)', 1, 120],
                                'max_audio_sec' => ['Max audio (sec)', 1, 300],
                            ] as $field => [$fieldLabel, $min, $max])
                                <label class="block text-xs" style="color: var(--vc-ink-muted);">
                                    {{ $fieldLabel }}
                                    <input type="number" name="limits[{{ $plan }}][{{ $field }}]" min="{{ $min }}" max="{{ $max }}" required
                                        value="{{ old("limits.{$plan}.{$field}", $settings[$plan][$field] ?? '') }}"
                                        class="vc-input mt-1.5 w-full px-3 py-2">
                                </label>
                            @endforeach
                        </div>
                    </fieldset>
                @endforeach

                <div class="pt-1">
                    <button type="submit" class="vc-btn-primary px-5 py-2.5 text-xs cursor-pointer">
                        Save limits
                    </button>
                </div>
            </form>
        </section>

    </div>
</x-admin-layout>
