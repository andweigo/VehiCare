<x-admin-layout>
    <x-slot name="header">Overview</x-slot>

    <link href="https://unpkg.com/maplibre-gl@3.6.2/dist/maplibre-gl.css" rel="stylesheet" />
    <script src="https://unpkg.com/maplibre-gl@3.6.2/dist/maplibre-gl.js"></script>

    @php
        $freePercent = $totalUsers ? round(($freeUsers / $totalUsers) * 100) : 0;
        $premiumPercent = $totalUsers ? round(($premiumUsers / $totalUsers) * 100) : 0;
    @endphp

    <div class="space-y-8">

        <!-- 1. Open Hairline Key Metrics Strip -->
        <section class="vc-surface grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x overflow-hidden" style="border-color: var(--vc-border);">
            <a href="{{ route('admin.users.index') }}" class="p-5 sm:p-6 transition-colors hover:bg-[var(--vc-hover)]" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Users</p>
                <p class="mt-2 text-3xl font-bold tracking-tight tabular-nums" style="color: var(--vc-ink);">{{ number_format($totalUsers) }}</p>
            </a>
            <a href="{{ route('admin.vehicles.index') }}" class="p-5 sm:p-6 transition-colors hover:bg-[var(--vc-hover)] border-l lg:border-l-0" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Vehicles</p>
                <p class="mt-2 text-3xl font-bold tracking-tight tabular-nums" style="color: var(--vc-ink);">{{ number_format($totalVehicles) }}</p>
            </a>
            <a href="{{ route('admin.diagnostics.index') }}" class="p-5 sm:p-6 transition-colors hover:bg-[var(--vc-hover)]" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Diagnoses</p>
                <p class="mt-2 text-3xl font-bold tracking-tight tabular-nums" style="color: var(--vc-ink);">{{ number_format($diagnosticsPerformed) }}</p>
            </a>
            <a href="{{ route('admin.users.index', ['status' => 'active']) }}" class="p-5 sm:p-6 transition-colors hover:bg-[var(--vc-hover)] border-l lg:border-l-0" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Active accounts</p>
                <p class="mt-2 text-3xl font-bold tracking-tight tabular-nums" style="color: var(--vc-success);">{{ number_format($activeUsers) }}</p>
            </a>
        </section>

        <!-- 2. AI Activity Chart -->
        <section class="vc-surface p-6 space-y-5">
            <div class="flex items-baseline justify-between gap-4">
                <div>
                    <h2 class="text-sm font-semibold" style="color: var(--vc-ink);">AI activity</h2>
                    <p class="text-xs mt-0.5" style="color: var(--vc-ink-muted);">Daily consultations over the last 30 days</p>
                </div>
                <a href="{{ route('admin.ai-activity.index') }}" class="text-xs font-medium transition-opacity hover:opacity-75" style="color: var(--vc-accent-ink);">
                    Telemetry &rarr;
                </a>
            </div>
            <div class="relative w-full" style="height: 240px;">
                <canvas id="overviewAiChart"></canvas>
            </div>
        </section>

        <!-- 3. Plans + Quick Summary & Recent Users -->
        <div class="grid gap-6 lg:grid-cols-12">

            <!-- Left Column: Plans & Attention Rows -->
            <section class="lg:col-span-5 vc-surface p-6 flex flex-col justify-between gap-6">
                <div class="space-y-4">
                    <h2 class="text-sm font-semibold" style="color: var(--vc-ink);">Subscriptions</h2>

                    <div class="space-y-3.5">
                        <div>
                            <div class="flex justify-between text-xs mb-1.5">
                                <span style="color: var(--vc-ink-soft);">Premium</span>
                                <span class="font-medium tabular-nums" style="color: var(--vc-ink);">{{ number_format($premiumUsers) }} <span style="color: var(--vc-ink-muted);">({{ $premiumPercent }}%)</span></span>
                            </div>
                            <div class="h-1.5 w-full rounded-full overflow-hidden" style="background-color: var(--vc-surface-alt);">
                                <div class="h-full rounded-full" style="width: {{ $premiumPercent }}%; background-color: var(--vc-accent);"></div>
                            </div>
                        </div>

                        <div>
                            <div class="flex justify-between text-xs mb-1.5">
                                <span style="color: var(--vc-ink-soft);">Free</span>
                                <span class="font-medium tabular-nums" style="color: var(--vc-ink);">{{ number_format($freeUsers) }} <span style="color: var(--vc-ink-muted);">({{ $freePercent }}%)</span></span>
                            </div>
                            <div class="h-1.5 w-full rounded-full overflow-hidden" style="background-color: var(--vc-surface-alt);">
                                <div class="h-full rounded-full" style="width: {{ $freePercent }}%; background-color: var(--vc-ink-muted);"></div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Mobile-style Clean Hairline Rows -->
                <div class="divide-y border-t pt-2" style="border-color: var(--vc-border);">
                    <a href="{{ route('admin.correction-requests.index') }}" class="flex items-center justify-between py-3 text-xs transition-colors hover:opacity-75" style="border-color: var(--vc-border);">
                        <span style="color: var(--vc-ink-soft);">Pending corrections</span>
                        <span class="font-semibold tabular-nums" style="color: {{ $pendingCorrectionRequests > 0 ? 'var(--vc-accent-ink)' : 'var(--vc-ink)' }};">{{ number_format($pendingCorrectionRequests) }} &rsaquo;</span>
                    </a>
                    <a href="{{ route('admin.admins.index') }}" class="flex items-center justify-between py-3 text-xs transition-colors hover:opacity-75" style="border-color: var(--vc-border);">
                        <span style="color: var(--vc-ink-soft);">Administrators</span>
                        <span class="font-semibold tabular-nums" style="color: var(--vc-ink);">{{ number_format($totalAdmins) }} &rsaquo;</span>
                    </a>
                    <a href="{{ route('admin.repair-shops.index') }}" class="flex items-center justify-between py-3 text-xs transition-colors hover:opacity-75" style="border-color: var(--vc-border);">
                        <span style="color: var(--vc-ink-soft);">Mapped repair shops</span>
                        <span class="font-semibold tabular-nums" style="color: var(--vc-ink);">{{ number_format($repairShops->count()) }} &rsaquo;</span>
                    </a>
                </div>
            </section>

            <!-- Right Column: Recent Users -->
            <section class="lg:col-span-7 vc-surface overflow-hidden">
                <div class="flex items-center justify-between px-6 py-4 border-b" style="border-color: var(--vc-border);">
                    <h2 class="text-sm font-semibold" style="color: var(--vc-ink);">Recent users</h2>
                    <a href="{{ route('admin.users.index') }}" class="text-xs font-medium transition-opacity hover:opacity-75" style="color: var(--vc-accent-ink);">
                        All users &rarr;
                    </a>
                </div>

                <div class="overflow-x-auto">
                    <table class="vc-table">
                        <thead>
                            <tr>
                                <th>User</th>
                                <th>Plan</th>
                                <th>Status</th>
                                <th class="text-right"></th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse($recentUsers as $user)
                                <tr>
                                    <td>
                                        <p class="font-semibold" style="color: var(--vc-ink);">{{ $user->name }}</p>
                                        <p class="text-[11px]" style="color: var(--vc-ink-muted);">{{ $user->email }}</p>
                                    </td>
                                    <td>
                                        <span class="text-xs font-medium" style="color: {{ $user->subscription_plan === 'premium' ? 'var(--vc-accent-ink)' : 'var(--vc-ink-soft)' }};">
                                            {{ $user->subscription_plan === 'premium' ? 'Premium' : 'Free' }}
                                        </span>
                                    </td>
                                    <td>
                                        @if($user->is_active)
                                            <span class="vc-dot" style="color: var(--vc-success);">Active</span>
                                        @else
                                            <span class="vc-dot" style="color: var(--vc-danger);">Disabled</span>
                                        @endif
                                    </td>
                                    <td class="text-right">
                                        <a href="{{ route('admin.users.show', $user->id) }}" class="text-xs font-medium transition-colors hover:underline" style="color: var(--vc-ink-soft);">
                                            View
                                        </a>
                                    </td>
                                </tr>
                            @empty
                                <tr>
                                    <td colspan="4" class="text-center py-8" style="color: var(--vc-ink-muted);">No recent users.</td>
                                </tr>
                            @endforelse
                        </tbody>
                    </table>
                </div>
            </section>
        </div>

        <!-- 4. Repair Shops Map -->
        <section class="vc-surface overflow-hidden">
            <div class="flex items-center justify-between px-6 py-4 border-b" style="border-color: var(--vc-border);">
                <div class="flex items-baseline gap-2.5">
                    <h2 class="text-sm font-semibold" style="color: var(--vc-ink);">Repair shops</h2>
                    <span class="text-xs" style="color: var(--vc-ink-muted);">{{ $repairShops->count() }} mapped</span>
                </div>
                <a href="{{ route('admin.repair-shops.index') }}" class="text-xs font-medium transition-opacity hover:opacity-75" style="color: var(--vc-accent-ink);">
                    Manage &rarr;
                </a>
            </div>

            @if($repairShops->isNotEmpty())
                <div id="admin-repair-shops-map" class="h-[340px] w-full sm:h-[400px]" style="background-color: var(--vc-surface-alt);" role="application" aria-label="Map of repair shop locations"></div>
            @else
                <div class="flex min-h-[200px] flex-col items-center justify-center gap-2 px-6 text-center">
                    <p class="text-sm font-medium" style="color: var(--vc-ink);">No mapped repair shops yet</p>
                    <a href="{{ route('admin.repair-shops.create') }}" class="vc-btn-primary mt-1 px-4 py-2 text-xs">Add shop</a>
                </div>
            @endif
        </section>

    </div>

    @if($repairShops->isNotEmpty())
        <script>
            document.addEventListener('DOMContentLoaded', function () {
                const shops = @json($repairShopMapData);
                const bounds = new maplibregl.LngLatBounds();
                const map = new maplibregl.Map({
                    container: 'admin-repair-shops-map',
                    style: {
                        version: 8,
                        sources: {
                            'street-tiles': {
                                type: 'raster',
                                tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'],
                                tileSize: 256,
                                attribution: '© Esri, OpenStreetMap'
                            }
                        },
                        layers: [{
                            id: 'street-tiles-layer',
                            type: 'raster',
                            source: 'street-tiles',
                            minzoom: 0,
                            maxzoom: 19
                        }]
                    },
                    center: [121.0315, 14.6507],
                    zoom: 5
                });

                shops.forEach(function (shop) {
                    const longitude = Number(shop.longitude);
                    const latitude = Number(shop.latitude);
                    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return;

                    const markerElement = document.createElement('button');
                    markerElement.type = 'button';
                    markerElement.setAttribute('aria-label', shop.name);
                    markerElement.style.width = '14px';
                    markerElement.style.height = '14px';
                    markerElement.style.borderRadius = '50%';
                    markerElement.style.border = '2px solid #FFFFFF';
                    markerElement.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.32)';
                    markerElement.style.backgroundColor = shop.active ? '#16A34A' : '#71717A';

                    const popupContent = document.createElement('div');
                    popupContent.className = 'space-y-1 text-xs';
                    const shopName = document.createElement('strong');
                    shopName.className = 'block text-sm font-semibold';
                    shopName.textContent = shop.name || 'Repair Shop';
                    const shopAddress = document.createElement('p');
                    shopAddress.textContent = shop.address || 'Address not provided';
                    const shopCategory = document.createElement('p');
                    shopCategory.textContent = `${shop.category} · ${shop.active ? 'Active' : 'Inactive'}`;
                    popupContent.append(shopName, shopAddress, shopCategory);
                    if (shop.contact) {
                        const shopContact = document.createElement('p');
                        shopContact.textContent = shop.contact;
                        popupContent.appendChild(shopContact);
                    }
                    const directions = document.createElement('a');
                    directions.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latitude},${longitude}`)}`;
                    directions.target = '_blank';
                    directions.rel = 'noopener noreferrer';
                    directions.textContent = 'Directions →';
                    directions.style.color = '#FF5D2E';
                    directions.className = 'mt-1.5 inline-block font-semibold';
                    popupContent.appendChild(directions);

                    new maplibregl.Marker({ element: markerElement })
                        .setLngLat([longitude, latitude])
                        .setPopup(new maplibregl.Popup({ offset: 14 }).setDOMContent(popupContent))
                        .addTo(map);
                    bounds.extend([longitude, latitude]);
                });

                map.addControl(new maplibregl.NavigationControl(), 'top-right');
                if (shops.length === 1) {
                    map.setCenter([Number(shops[0].longitude), Number(shops[0].latitude)]);
                    map.setZoom(13);
                } else if (!bounds.isEmpty()) {
                    map.fitBounds(bounds, { padding: 56, maxZoom: 13 });
                }
            });
        </script>
    @endif

    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <script>
        document.addEventListener('DOMContentLoaded', function () {
            const overviewCtx = document.getElementById('overviewAiChart');
            if (!overviewCtx) return;

            const labels = @json($aiChartLabels);
            const dataValues = @json($aiChartData);

            const readPalette = () => {
                const styles = getComputedStyle(document.documentElement);
                return {
                    grid: styles.getPropertyValue('--vc-chart-grid').trim() || 'rgba(16, 16, 20, 0.055)',
                    tick: styles.getPropertyValue('--vc-chart-tick').trim() || '#787882',
                    tooltipBg: styles.getPropertyValue('--vc-tooltip-bg').trim() || '#16161B',
                    tooltipBorder: styles.getPropertyValue('--vc-tooltip-border').trim() || 'rgba(255,255,255,0.1)',
                };
            };

            const palette = readPalette();

            const chart = new Chart(overviewCtx.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Consultations',
                        data: dataValues,
                        backgroundColor: '#FF5D2E',
                        hoverBackgroundColor: '#E54B1F',
                        borderRadius: 6,
                        borderSkipped: false,
                        maxBarThickness: 20,
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: palette.tooltipBg,
                            titleColor: '#F4F4F6',
                            bodyColor: '#A0A0AC',
                            borderColor: palette.tooltipBorder,
                            borderWidth: 1,
                            cornerRadius: 8,
                            padding: 10,
                            callbacks: {
                                label: (ctx) => ` ${ctx.parsed.y} consultation${ctx.parsed.y === 1 ? '' : 's'}`
                            }
                        }
                    },
                    scales: {
                        x: {
                            grid: { display: false },
                            border: { display: false },
                            ticks: {
                                color: palette.tick,
                                font: { size: 10 },
                                maxRotation: 0,
                                autoSkip: true,
                                maxTicksLimit: 10
                            }
                        },
                        y: {
                            beginAtZero: true,
                            border: { display: false },
                            ticks: {
                                precision: 0,
                                stepSize: 1,
                                color: palette.tick,
                                font: { size: 10 }
                            },
                            grid: { color: palette.grid }
                        }
                    }
                }
            });

            window.addEventListener('vehicare:themechange', function () {
                const next = readPalette();
                chart.options.scales.x.ticks.color = next.tick;
                chart.options.scales.y.ticks.color = next.tick;
                chart.options.scales.y.grid.color = next.grid;
                chart.options.plugins.tooltip.backgroundColor = next.tooltipBg;
                chart.options.plugins.tooltip.borderColor = next.tooltipBorder;
                chart.update();
            });
        });
    </script>
</x-admin-layout>
