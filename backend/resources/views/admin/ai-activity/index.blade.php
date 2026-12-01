<x-admin-layout>
    <x-slot name="header">AI activity</x-slot>

    <div class="space-y-7">

        <!-- Open Hairline Metrics Strip -->
        <section class="vc-surface grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x overflow-hidden" style="border-color: var(--vc-border);">
            <div class="p-5" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Requests ({{ $days }}d)</p>
                <p class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($totalAiUsagePeriod) }}</p>
            </div>
            <div class="p-5 border-l lg:border-l-0" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Daily average</p>
                <p class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-accent-ink);">{{ $avgDailyUsage }}</p>
            </div>
            <div class="p-5" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">All-time diagnoses</p>
                <p class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ number_format($totalDiagnostics) }}</p>
            </div>
            <div class="p-5 border-l lg:border-l-0" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Failed ({{ $days }}d)</p>
                <p class="mt-1.5 text-2xl font-bold tabular-nums" style="color: {{ $failedRequests > 0 ? 'var(--vc-danger)' : 'var(--vc-success)' }};">{{ number_format($failedRequests) }}</p>
            </div>
        </section>

        <!-- Daily Usage Chart -->
        <section class="vc-surface p-6 space-y-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 class="text-sm font-semibold" style="color: var(--vc-ink);">Daily usage</h2>
                    <p class="text-xs mt-0.5" style="color: var(--vc-ink-muted);">{{ number_format($successfulRequests) }} completed in selected period</p>
                </div>
                <form method="GET" action="{{ route('admin.ai-activity.index') }}">
                    <select name="days" onchange="this.form.submit()" class="vc-input px-3 py-1.5 text-xs">
                        <option value="7" {{ $days == 7 ? 'selected' : '' }}>Last 7 days</option>
                        <option value="30" {{ $days == 30 ? 'selected' : '' }}>Last 30 days</option>
                        <option value="60" {{ $days == 60 ? 'selected' : '' }}>Last 60 days</option>
                        <option value="90" {{ $days == 90 ? 'selected' : '' }}>Last 90 days</option>
                    </select>
                </form>
            </div>

            <div class="relative w-full" style="height: 290px;">
                <canvas id="aiDailyChart"></canvas>
            </div>
        </section>

        <!-- Recent Failed Requests -->
        <section class="vc-surface overflow-hidden">
            <div class="px-6 py-4 border-b" style="border-color: var(--vc-border);">
                <h2 class="text-sm font-semibold" style="color: var(--vc-ink);">Recent failures</h2>
                <p class="text-xs mt-0.5" style="color: var(--vc-ink-muted);">Metadata only — prompts and user credentials are never exposed.</p>
            </div>
            <div class="overflow-x-auto">
                <table class="vc-table">
                    <thead>
                        <tr>
                            <th>Request</th>
                            <th>Plan</th>
                            <th>Input</th>
                            <th>Error code</th>
                            <th>Duration</th>
                            <th>Recorded</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($recentFailures as $failure)
                            <tr>
                                <td class="font-mono text-xs" style="color: var(--vc-ink);">#{{ $failure->id }}</td>
                                <td>{{ ucfirst($failure->plan) }}</td>
                                <td>{{ ucfirst($failure->input_type) }}</td>
                                <td class="font-mono text-xs">{{ $failure->error_code ?: '—' }}</td>
                                <td class="tabular-nums">{{ $failure->duration_ms !== null ? number_format($failure->duration_ms) . ' ms' : '—' }}</td>
                                <td class="text-xs" style="color: var(--vc-ink-muted);">{{ $failure->created_at?->timezone(config('app.admin_timezone'))->format('M d, Y h:i A') ?? '—' }}</td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="6" class="py-10 text-center text-xs" style="color: var(--vc-ink-muted);">No failed requests recorded.</td>
                            </tr>
                        @endforelse
                    </tbody>
                </table>
            </div>

            @if(method_exists($recentFailures, 'hasPages') && $recentFailures->hasPages())
                <div class="px-5 py-3.5 border-t" style="border-color: var(--vc-border);">
                    {{ $recentFailures->links() }}
                </div>
            @endif
        </section>

    </div>

    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <script>
        document.addEventListener('DOMContentLoaded', function () {
            const canvas = document.getElementById('aiDailyChart');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');

            const labels = @json($chartLabels);
            const dataValues = @json($chartData);
            const userValues = @json($uniqueUserData);

            const readPalette = () => {
                const styles = getComputedStyle(document.documentElement);
                const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
                return {
                    grid: styles.getPropertyValue('--vc-chart-grid').trim() || 'rgba(16, 16, 20, 0.055)',
                    tick: styles.getPropertyValue('--vc-chart-tick').trim() || '#787882',
                    legend: styles.getPropertyValue('--vc-ink-soft').trim() || '#52525B',
                    tooltipBg: styles.getPropertyValue('--vc-tooltip-bg').trim() || '#16161B',
                    tooltipBorder: styles.getPropertyValue('--vc-tooltip-border').trim() || 'rgba(255,255,255,0.1)',
                    line: isDark ? '#67D5E8' : '#0EA5C6',
                };
            };

            const palette = readPalette();

            const chart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [
                        {
                            type: 'bar',
                            label: 'Consultations',
                            data: dataValues,
                            backgroundColor: '#FF5D2E',
                            hoverBackgroundColor: '#E54B1F',
                            borderRadius: 6,
                            borderSkipped: false,
                            maxBarThickness: 24,
                            order: 2,
                        },
                        {
                            type: 'line',
                            label: 'Unique users',
                            data: userValues,
                            borderColor: palette.line,
                            borderWidth: 2,
                            borderDash: [4, 4],
                            pointBackgroundColor: palette.line,
                            pointBorderColor: '#FFFFFF',
                            pointRadius: 3,
                            fill: false,
                            tension: 0.25,
                            order: 1,
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: { mode: 'index', intersect: false },
                    plugins: {
                        legend: {
                            position: 'top',
                            align: 'end',
                            labels: { color: palette.legend, font: { size: 11 }, usePointStyle: true, padding: 16 }
                        },
                        tooltip: {
                            backgroundColor: palette.tooltipBg,
                            titleColor: '#F4F4F6',
                            bodyColor: '#A0A0AC',
                            borderColor: palette.tooltipBorder,
                            borderWidth: 1,
                            cornerRadius: 8,
                            padding: 10,
                            usePointStyle: true
                        }
                    },
                    scales: {
                        x: {
                            grid: { display: false },
                            border: { display: false },
                            ticks: { color: palette.tick, font: { size: 10 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 12 }
                        },
                        y: {
                            beginAtZero: true,
                            border: { display: false },
                            ticks: { precision: 0, stepSize: 1, color: palette.tick, font: { size: 10 } },
                            grid: { color: palette.grid }
                        }
                    }
                }
            });

            window.addEventListener('vehicare:themechange', function () {
                const next = readPalette();
                chart.data.datasets[1].borderColor = next.line;
                chart.data.datasets[1].pointBackgroundColor = next.line;
                chart.options.plugins.legend.labels.color = next.legend;
                chart.options.plugins.tooltip.backgroundColor = next.tooltipBg;
                chart.options.plugins.tooltip.borderColor = next.tooltipBorder;
                chart.options.scales.x.ticks.color = next.tick;
                chart.options.scales.y.ticks.color = next.tick;
                chart.options.scales.y.grid.color = next.grid;
                chart.update();
            });
        });
    </script>
</x-admin-layout>
