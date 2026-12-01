<x-admin-layout>
    <x-slot name="header">Overview</x-slot>
    <x-slot name="description">VehiCare Platform Control Center &amp; Real-time Metrics</x-slot>

    <link href="https://unpkg.com/maplibre-gl@3.6.2/dist/maplibre-gl.css" rel="stylesheet" />
    <script src="https://unpkg.com/maplibre-gl@3.6.2/dist/maplibre-gl.js"></script>

    @php
        $freePercent = $totalUsers ? round(($freeUsers / $totalUsers) * 100) : 0;
        $premiumPercent = $totalUsers ? round(($premiumUsers / $totalUsers) * 100) : 0;
    @endphp

    <div class="space-y-6">

        <!-- ========================================== -->
        <!-- 1. STUDIO KPI METRIC CARDS                 -->
        <!-- ========================================== -->
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <!-- TOTAL USERS -->
            <a href="{{ route('admin.users.index') }}" class="vc-card vc-card-hover p-5 flex flex-col justify-between group">
                <div class="flex items-center justify-between gap-2">
                    <span class="vc-eyebrow">Total Users</span>
                    <div class="flex h-9 w-9 items-center justify-center rounded-xl transition-transform group-hover:scale-105" style="background-color: var(--vc-accent-soft); color: var(--vc-accent);">
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/>
                        </svg>
                    </div>
                </div>
                <div class="mt-4">
                    <p class="text-3xl font-extrabold tracking-tight tabular-nums" style="color: var(--vc-ink);">{{ number_format($totalUsers) }}</p>
                    <p class="mt-1 text-[11.5px]" style="color: var(--vc-ink-muted);">Registered platform accounts</p>
                </div>
            </a>

            <!-- TOTAL VEHICLES -->
            <a href="{{ route('admin.vehicles.index') }}" class="vc-card vc-card-hover p-5 flex flex-col justify-between group">
                <div class="flex items-center justify-between gap-2">
                    <span class="vc-eyebrow">Connected Fleet</span>
                    <div class="flex h-9 w-9 items-center justify-center rounded-xl transition-transform group-hover:scale-105" style="background-color: var(--vc-success-soft); color: var(--vc-success);">
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0zM13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0"/>
                        </svg>
                    </div>
                </div>
                <div class="mt-4">
                    <p class="text-3xl font-extrabold tracking-tight tabular-nums" style="color: var(--vc-ink);">{{ number_format($totalVehicles) }}</p>
                    <p class="mt-1 text-[11.5px]" style="color: var(--vc-ink-muted);">Cars, motorcycles &amp; bicycles</p>
                </div>
            </a>

            <!-- TOTAL DIAGNOSES -->
            <a href="{{ route('admin.diagnostics.index') }}" class="vc-card vc-card-hover p-5 flex flex-col justify-between group">
                <div class="flex items-center justify-between gap-2">
                    <span class="vc-eyebrow">Revy Diagnoses</span>
                    <div class="flex h-9 w-9 items-center justify-center rounded-xl transition-transform group-hover:scale-105" style="background-color: var(--vc-info-soft); color: var(--vc-info);">
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"/>
                        </svg>
                    </div>
                </div>
                <div class="mt-4">
                    <p class="text-3xl font-extrabold tracking-tight tabular-nums" style="color: var(--vc-ink);">{{ number_format($diagnosticsPerformed) }}</p>
                    <p class="mt-1 text-[11.5px]" style="color: var(--vc-ink-muted);">AI symptom assessments saved</p>
                </div>
            </a>

            <!-- ACTIVE USERS -->
            <a href="{{ route('admin.users.index', ['status' => 'active']) }}" class="vc-card vc-card-hover p-5 flex flex-col justify-between group">
                <div class="flex items-center justify-between gap-2">
                    <span class="vc-eyebrow">Active Accounts</span>
                    <div class="flex h-9 w-9 items-center justify-center rounded-xl transition-transform group-hover:scale-105" style="background-color: var(--vc-success-soft); color: var(--vc-success);">
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                        </svg>
                    </div>
                </div>
                <div class="mt-4">
                    <p class="text-3xl font-extrabold tracking-tight tabular-nums" style="color: var(--vc-ink);">{{ number_format($activeUsers) }}</p>
                    <p class="mt-1 text-[11.5px]" style="color: var(--vc-ink-muted);">Verified active status</p>
                </div>
            </a>
        </div>

        <!-- ========================================== -->
        <!-- 2. AI ACTIVITY USAGE CHART                 -->
        <!-- ========================================== -->
        <section class="vc-card p-6 space-y-5">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <p class="vc-eyebrow">Telemetry &bull; Last 30 Days</p>
                    <h2 class="text-base font-extrabold tracking-tight mt-0.5" style="color: var(--vc-ink);">AI Activity Usage</h2>
                    <p class="text-xs mt-0.5" style="color: var(--vc-ink-muted);">Daily Revy diagnostic inferences performed across all user vehicles</p>
                </div>
                <a href="{{ route('admin.ai-activity.index') }}" class="vc-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs self-start sm:self-auto">
                    <span>Full Telemetry</span>
                    <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3"/>
                    </svg>
                </a>
            </div>

            <div class="relative w-full" style="height: 280px;">
                <canvas id="overviewAiChart"></canvas>
            </div>
        </section>

        <!-- ========================================== -->
        <!-- 3. PLATFORM ANALYTICS + REVY AI STATUS     -->
        <!-- ========================================== -->
        <div class="grid gap-6 xl:grid-cols-3">

            <!-- Subscription Distribution & Fleet Summary -->
            <section class="xl:col-span-2 vc-card p-6 flex flex-col justify-between gap-6">
                <div class="space-y-5">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <p class="vc-eyebrow">Subscription Mix</p>
                            <h2 class="text-base font-extrabold tracking-tight mt-0.5" style="color: var(--vc-ink);">Platform Analytics</h2>
                            <p class="text-xs mt-0.5" style="color: var(--vc-ink-muted);">Live member distribution across Free and Premium plans</p>
                        </div>
                        <span class="font-mono rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-wider" style="background-color: var(--vc-surface-alt); border-color: var(--vc-border); color: var(--vc-ink-soft);">
                            Live Database
                        </span>
                    </div>

                    <!-- Progress Bars -->
                    <div class="space-y-4">
                        <div>
                            <div class="flex items-center justify-between text-xs mb-1.5">
                                <span class="font-semibold" style="color: var(--vc-ink);">Free Tier</span>
                                <span class="font-mono text-[11px] font-semibold" style="color: var(--vc-ink-soft);">
                                    {{ number_format($freeUsers) }} users ({{ $freePercent }}%)
                                </span>
                            </div>
                            <div class="h-2.5 w-full rounded-full overflow-hidden" style="background-color: var(--vc-surface-alt);">
                                <div class="h-full rounded-full transition-all duration-500" style="width: {{ $freePercent }}%; background-color: var(--vc-ink-muted);"></div>
                            </div>
                        </div>

                        <div>
                            <div class="flex items-center justify-between text-xs mb-1.5">
                                <span class="font-bold" style="color: var(--vc-accent-ink);">Premium Tier</span>
                                <span class="font-mono text-[11px] font-semibold" style="color: var(--vc-accent-ink);">
                                    {{ number_format($premiumUsers) }} users ({{ $premiumPercent }}%)
                                </span>
                            </div>
                            <div class="h-2.5 w-full rounded-full overflow-hidden" style="background-color: var(--vc-surface-alt);">
                                <div class="h-full rounded-full transition-all duration-500" style="width: {{ $premiumPercent }}%; background-color: var(--vc-accent);"></div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Secondary Metric Tiles -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t" style="border-color: var(--vc-border);">
                    <div class="vc-subcard p-3.5 text-center">
                        <p class="vc-eyebrow">Pending Corrections</p>
                        <p class="mt-1.5 text-2xl font-extrabold tabular-nums" style="color: var(--vc-warning);">{{ number_format($pendingCorrectionRequests) }}</p>
                    </div>
                    <div class="vc-subcard p-3.5 text-center">
                        <p class="vc-eyebrow">Administrators</p>
                        <p class="mt-1.5 text-2xl font-extrabold tabular-nums" style="color: var(--vc-ink);">{{ number_format($totalAdmins) }}</p>
                    </div>
                    <div class="vc-subcard p-3.5 text-center">
                        <p class="vc-eyebrow">Mapped Vehicles</p>
                        <p class="mt-1.5 text-2xl font-extrabold tabular-nums" style="color: var(--vc-success);">{{ number_format($totalVehicles) }}</p>
                    </div>
                </div>
            </section>

            <!-- Revy AI Engine Card -->
            <section class="vc-card p-6 flex flex-col justify-between gap-5">
                <div class="space-y-4">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-3">
                            <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border" style="background-color: var(--vc-accent-soft); border-color: var(--vc-accent-border);">
                                <img src="{{ asset('images/revy/rev_scan.png') }}" alt="Revy AI Assistant" class="h-10 w-10 object-contain" />
                            </div>
                            <div>
                                <p class="vc-eyebrow">Diagnostic Core</p>
                                <h2 class="text-base font-extrabold tracking-tight" style="color: var(--vc-ink);">Revy AI Engine</h2>
                            </div>
                        </div>
                        <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase" style="background-color: var(--vc-success-soft); color: var(--vc-success);">
                            <span class="h-1.5 w-1.5 rounded-full animate-pulse" style="background-color: var(--vc-success);"></span>
                            Online
                        </span>
                    </div>

                    <p class="text-xs leading-relaxed" style="color: var(--vc-ink-soft);">
                        Revy powers multi-modal symptom diagnostics, severity scoring, repair cost estimation, and smart maintenance schedules for every member.
                    </p>

                    <div class="vc-subcard p-3.5 space-y-2.5 text-xs">
                        <div class="flex items-center justify-between gap-2">
                            <span style="color: var(--vc-ink-muted);">Modalities</span>
                            <span class="font-semibold" style="color: var(--vc-ink);">Text, Voice &amp; Photo</span>
                        </div>
                        <div class="flex items-center justify-between gap-2 pt-2 border-t" style="border-color: var(--vc-border);">
                            <span style="color: var(--vc-ink-muted);">Adaptive Depth</span>
                            <span class="font-mono text-[11px] font-semibold" style="color: var(--vc-accent-ink);">Quick &bull; Balanced &bull; Deep</span>
                        </div>
                    </div>
                </div>

                <a href="{{ route('admin.correction-requests.index') }}" class="vc-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs">
                    <span>Review Correction Requests ({{ $pendingCorrectionRequests }})</span>
                    <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3"/>
                    </svg>
                </a>
            </section>
        </div>

        <!-- ========================================== -->
        <!-- 4. REPAIR SHOP LOCATIONS MAP               -->
        <!-- ========================================== -->
        <section class="vc-card overflow-hidden">
            <div class="flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between" style="border-color: var(--vc-border);">
                <div>
                    <p class="vc-eyebrow">Partner Network</p>
                    <h2 class="text-base font-extrabold tracking-tight mt-0.5" style="color: var(--vc-ink);">Repair Shop Locations</h2>
                    <p class="mt-0.5 text-xs" style="color: var(--vc-ink-muted);">
                        {{ $repairShops->count() }} {{ \Illuminate\Support\Str::plural('shop', $repairShops->count()) }} with verified map coordinates
                    </p>
                </div>
                <div class="flex flex-wrap items-center gap-3">
                    <div class="flex items-center gap-3 font-mono text-[10.5px]" style="color: var(--vc-ink-soft);">
                        <span class="inline-flex items-center gap-1.5">
                            <span class="h-2.5 w-2.5 rounded-full bg-[#16A34A]"></span> Active
                        </span>
                        <span class="inline-flex items-center gap-1.5">
                            <span class="h-2.5 w-2.5 rounded-full bg-[#71717A]"></span> Inactive
                        </span>
                    </div>
                    <a href="{{ route('admin.repair-shops.index') }}" class="vc-btn-secondary px-4 py-2 text-xs">
                        Manage Shops
                    </a>
                </div>
            </div>

            @if($repairShops->isNotEmpty())
                <div id="admin-repair-shops-map" class="h-[360px] w-full sm:h-[430px]" style="background-color: var(--vc-surface-alt);" role="application" aria-label="Map of repair shop locations"></div>
            @else
                <div class="flex min-h-[240px] flex-col items-center justify-center gap-2 px-6 text-center">
                    <p class="text-sm font-bold" style="color: var(--vc-ink);">No mapped repair shops yet</p>
                    <p class="max-w-md text-xs" style="color: var(--vc-ink-muted);">Add a repair shop with valid latitude and longitude to see it on the admin dashboard map.</p>
                    <a href="{{ route('admin.repair-shops.create') }}" class="vc-btn-primary mt-2 px-5 py-2.5 text-xs">Add Repair Shop</a>
                </div>
            @endif
        </section>

        <!-- ========================================== -->
        <!-- 5. RECENT USERS & VEHICLES TABLE           -->
        <!-- ========================================== -->
        <section class="vc-card overflow-hidden">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 border-b" style="border-color: var(--vc-border);">
                <div>
                    <p class="vc-eyebrow">Latest Signups</p>
                    <h2 class="text-base font-extrabold tracking-tight mt-0.5" style="color: var(--vc-ink);">Recent Users &amp; Vehicles</h2>
                    <p class="text-xs mt-0.5" style="color: var(--vc-ink-muted);">Newest registered members and their connected garage count</p>
                </div>
                <a href="{{ route('admin.users.index') }}" class="inline-flex items-center gap-1 text-xs font-bold transition-opacity hover:opacity-80" style="color: var(--vc-accent-ink);">
                    <span>View All Users</span>
                    <span>&rarr;</span>
                </a>
            </div>

            <div class="overflow-x-auto">
                <table class="w-full text-left text-xs">
                    <thead class="border-b" style="background-color: var(--vc-surface-alt); border-color: var(--vc-border); color: var(--vc-ink-muted);">
                        <tr>
                            <th class="px-5 py-3.5 uppercase">User</th>
                            <th class="px-5 py-3.5 uppercase">Email</th>
                            <th class="px-5 py-3.5 uppercase">Plan</th>
                            <th class="px-5 py-3.5 uppercase">Vehicles</th>
                            <th class="px-5 py-3.5 uppercase">Status</th>
                            <th class="px-5 py-3.5 text-right uppercase">Actions</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y" style="border-color: var(--vc-border);">
                        @forelse($recentUsers as $user)
                            <tr class="transition-colors hover:bg-[var(--vc-hover)]" style="border-color: var(--vc-border);">
                                <td class="px-5 py-3.5">
                                    <div class="flex items-center gap-3">
                                        <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-display text-xs font-bold" style="background-color: var(--vc-surface-alt); border-color: var(--vc-border); color: var(--vc-ink);">
                                            {{ strtoupper(substr($user->name, 0, 1)) }}
                                        </div>
                                        <span class="font-bold" style="color: var(--vc-ink);">{{ $user->name }}</span>
                                    </div>
                                </td>
                                <td class="px-5 py-3.5" style="color: var(--vc-ink-soft);">{{ $user->email }}</td>
                                <td class="px-5 py-3.5">
                                    @if($user->subscription_plan === 'premium')
                                        <span class="inline-flex rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase" style="background-color: var(--vc-accent-soft); color: var(--vc-accent-ink); border: 1px solid var(--vc-accent-border);">
                                            Premium
                                        </span>
                                    @else
                                        <span class="inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase" style="background-color: var(--vc-surface-alt); border-color: var(--vc-border); color: var(--vc-ink-muted);">
                                            Free
                                        </span>
                                    @endif
                                </td>
                                <td class="px-5 py-3.5 font-mono font-semibold tabular-nums" style="color: var(--vc-ink);">
                                    {{ $user->vehicles_count ?? 0 }}
                                </td>
                                <td class="px-5 py-3.5">
                                    @if($user->is_active)
                                        <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold" style="background-color: var(--vc-success-soft); color: var(--vc-success);">
                                            <span class="h-1.5 w-1.5 rounded-full" style="background-color: var(--vc-success);"></span>
                                            Active
                                        </span>
                                    @else
                                        <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold" style="background-color: var(--vc-danger-soft); color: var(--vc-danger);">
                                            <span class="h-1.5 w-1.5 rounded-full" style="background-color: var(--vc-danger);"></span>
                                            Disabled
                                        </span>
                                    @endif
                                </td>
                                <td class="px-5 py-3.5 text-right">
                                    <a href="{{ route('admin.users.show', $user->id) }}" class="vc-btn-secondary inline-flex items-center px-3 py-1.5 text-[11px]">
                                        View Profile
                                    </a>
                                </td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="6" class="px-5 py-10 text-center text-xs" style="color: var(--vc-ink-muted);">
                                    No recent users found.
                                </td>
                            </tr>
                        @endforelse
                    </tbody>
                </table>
            </div>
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
                    markerElement.style.width = '16px';
                    markerElement.style.height = '16px';
                    markerElement.style.borderRadius = '50%';
                    markerElement.style.border = '2.5px solid #FFFFFF';
                    markerElement.style.boxShadow = '0 3px 10px rgba(0, 0, 0, 0.35)';
                    markerElement.style.backgroundColor = shop.active ? '#16A34A' : '#71717A';

                    const popupContent = document.createElement('div');
                    popupContent.className = 'space-y-1 text-xs';
                    const shopName = document.createElement('strong');
                    shopName.className = 'block text-sm font-bold';
                    shopName.textContent = shop.name || 'Repair Shop';
                    const shopAddress = document.createElement('p');
                    shopAddress.textContent = shop.address || 'Address not provided';
                    const shopCategory = document.createElement('p');
                    shopCategory.textContent = `Category: ${shop.category}`;
                    const shopStatus = document.createElement('p');
                    shopStatus.textContent = shop.active ? 'Status: Active' : 'Status: Inactive';
                    popupContent.append(shopName, shopAddress, shopCategory, shopStatus);
                    if (shop.contact) {
                        const shopContact = document.createElement('p');
                        shopContact.textContent = `Contact: ${shop.contact}`;
                        popupContent.appendChild(shopContact);
                    }
                    const directions = document.createElement('a');
                    directions.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latitude},${longitude}`)}`;
                    directions.target = '_blank';
                    directions.rel = 'noopener noreferrer';
                    directions.textContent = 'Open directions →';
                    directions.style.color = '#FF5D2E';
                    directions.className = 'mt-2 inline-block font-bold';
                    popupContent.appendChild(directions);

                    new maplibregl.Marker({ element: markerElement })
                        .setLngLat([longitude, latitude])
                        .setPopup(new maplibregl.Popup({ offset: 16 }).setDOMContent(popupContent))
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

    <!-- Theme-Aware AI Activity Overview Chart Script -->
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
                    grid: styles.getPropertyValue('--vc-chart-grid').trim() || 'rgba(16, 16, 20, 0.06)',
                    tick: styles.getPropertyValue('--vc-chart-tick').trim() || '#6B6B74',
                    tooltipBg: styles.getPropertyValue('--vc-tooltip-bg').trim() || '#16161B',
                    tooltipBorder: styles.getPropertyValue('--vc-tooltip-border').trim() || 'rgba(255,255,255,0.1)',
                };
            };

            const palette = readPalette();

            const chart = new Chart(overviewCtx.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: 'AI Diagnostic Runs',
                            data: dataValues,
                            backgroundColor: '#FF5D2E',
                            hoverBackgroundColor: '#E54B1F',
                            borderRadius: 7,
                            borderSkipped: false,
                            maxBarThickness: 26,
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: palette.tooltipBg,
                            titleColor: '#F5F5F7',
                            bodyColor: '#B4B4BE',
                            borderColor: palette.tooltipBorder,
                            borderWidth: 1,
                            cornerRadius: 10,
                            padding: 12,
                            callbacks: {
                                label: function (context) {
                                    const val = context.parsed.y;
                                    return ` ${val} consultation${val === 1 ? '' : 's'}`;
                                }
                            }
                        }
                    },
                    scales: {
                        x: {
                            grid: { display: false },
                            border: { display: false },
                            ticks: {
                                color: palette.tick,
                                font: { family: 'JetBrains Mono, monospace', size: 10 },
                                maxRotation: 45,
                                autoSkip: true,
                                maxTicksLimit: 15
                            }
                        },
                        y: {
                            beginAtZero: true,
                            border: { display: false },
                            ticks: {
                                precision: 0,
                                stepSize: 1,
                                color: palette.tick,
                                font: { family: 'JetBrains Mono, monospace', size: 10 }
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
