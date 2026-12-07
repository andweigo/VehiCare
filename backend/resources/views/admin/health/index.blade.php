<x-admin-layout>
    <x-slot name="header">System Health</x-slot>
    <x-slot name="description">Dependency reachability only; secrets and provider credentials are never shown</x-slot>

    <div class="grid gap-4 sm:grid-cols-2">
        @foreach(['Laravel database' => $database, 'AI service' => $aiService] as $label => $status)
            <div class="vc-surface p-5 flex items-start justify-between gap-4">
                <div>
                    <p class="text-xs font-medium uppercase tracking-wider" style="color: var(--vc-ink-muted);">{{ $label }}</p>
                    <p class="mt-2 text-lg font-extrabold" style="color: {{ $status === 'healthy' ? 'var(--vc-success)' : 'var(--vc-danger)' }};">{{ ucfirst($status) }}</p>
                </div>
                @if($label === 'AI service')
                    <a href="https://vehicare-ai-service.onrender.com"
                       target="_blank"
                       rel="noopener noreferrer"
                       class="vc-btn-primary px-3.5 py-2 text-xs shrink-0 inline-flex items-center gap-1.5">
                        <span>Toggle AI Service</span>
                        <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-4.5-6h6m0 0v6m0-6L10.5 13.5"/>
                        </svg>
                    </a>
                @endif
            </div>
        @endforeach
        <div class="vc-surface p-5">
            <p class="text-xs font-medium uppercase tracking-wider" style="color: var(--vc-ink-muted);">Broadcast connection</p>
            <p class="mt-2 text-lg font-extrabold" style="color: var(--vc-ink);">{{ $broadcast }}</p>
            <p class="mt-1 text-xs" style="color: {{ $reverbConfigured ? 'var(--vc-success)' : 'var(--vc-warning)' }};">
                {{ $reverbConfigured ? 'Reverb credentials configured' : 'Reverb not active or still using development defaults' }}
            </p>
        </div>
    </div>
    <p class="mt-4 text-[11px]" style="color: var(--vc-ink-muted);">This page does not verify external Gemini availability or guarantee end-to-end request success.</p>
</x-admin-layout>
