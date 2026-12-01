<x-admin-layout>
    <x-slot name="header">Reports</x-slot>

    <div class="space-y-6">

        <div class="flex justify-end">
            <button onclick="window.print()" class="vc-input px-4 py-2 text-xs font-medium cursor-pointer hover:border-[var(--vc-accent)]">
                Print summary
            </button>
        </div>

        <section class="vc-surface grid sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 overflow-hidden" style="border-color: var(--vc-border);">
            <div class="p-6 border-b sm:border-r" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Users</p>
                <p class="mt-2 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($stats['total_users'] ?? 0) }}</p>
                <p class="mt-1 text-xs" style="color: var(--vc-ink-muted);">Registered accounts</p>
            </div>
            <div class="p-6 border-b lg:border-r" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Vehicles</p>
                <p class="mt-2 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($stats['total_vehicles'] ?? 0) }}</p>
                <p class="mt-1 text-xs" style="color: var(--vc-ink-muted);">{{ number_format($stats['active_vehicles']) }} active &middot; {{ number_format($stats['archived_vehicles']) }} archived</p>
            </div>
            <div class="p-6 border-b sm:border-r" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Diagnostics</p>
                <p class="mt-2 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($stats['diagnostics']) }}</p>
                <p class="mt-1 text-xs" style="color: var(--vc-ink-muted);">Saved assessments</p>
            </div>
            <div class="p-6 border-b" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">AI requests</p>
                <p class="mt-2 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($stats['ai_successful'] + $stats['ai_failed']) }}</p>
                <p class="mt-1 text-xs" style="color: var(--vc-ink-muted);">{{ number_format($stats['ai_successful']) }} ok &middot; {{ number_format($stats['ai_failed']) }} failed</p>
            </div>
            <div class="p-6 border-b sm:border-b-0 sm:border-r" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Pending payments</p>
                <p class="mt-2 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($stats['pending_payments']) }}</p>
                <p class="mt-1 text-xs" style="color: var(--vc-ink-muted);">{{ number_format($stats['approved_payments']) }} approved</p>
            </div>
            <div class="p-6 border-b sm:border-b-0 lg:border-r" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Repair shops</p>
                <p class="mt-2 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($stats['active_repair_shops']) }}</p>
                <p class="mt-1 text-xs" style="color: var(--vc-ink-muted);">Active listings</p>
            </div>
            <div class="p-6 border-b sm:border-b-0 sm:border-r" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Service referrals</p>
                <p class="mt-2 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($stats['service_referrals']) }}</p>
                <p class="mt-1 text-xs" style="color: var(--vc-ink-muted);">Shop selections</p>
            </div>
            <div class="p-6">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Maintenance logs</p>
                <p class="mt-2 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($stats['maintenance_records']) }}</p>
                <p class="mt-1 text-xs" style="color: var(--vc-ink-muted);">Retained records</p>
            </div>
        </section>

    </div>
</x-admin-layout>
