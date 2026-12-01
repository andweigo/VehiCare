<!DOCTYPE html>
<html lang="en" class="h-full" data-theme="light">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ isset($header) ? strip_tags($header) . ' — VehiCare Admin' : 'VehiCare Admin Console' }}</title>

    <!-- Prevent Theme Flash Before Paint -->
    <script>
        (function () {
            try {
                var saved = localStorage.getItem('vehicare-admin-theme');
                var theme = (saved === 'dark' || saved === 'light') ? saved : 'light';
                document.documentElement.setAttribute('data-theme', theme);
            } catch (e) {
                document.documentElement.setAttribute('data-theme', 'light');
            }
        })();
    </script>

    <!-- Google Fonts: Syne, Plus Jakarta Sans & JetBrains Mono (Matching VehiCare Mobile & Website) -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Syne:wght@700;800&display=swap" rel="stylesheet">

    @if (file_exists(public_path('build/manifest.json')) || file_exists(public_path('hot')))
        @vite(['resources/css/app.css'])
    @else
        <script src="https://cdn.tailwindcss.com"></script>
        <style>
            :root, html[data-theme="light"] {
                --vc-canvas: #F4F4F0; --vc-surface: #FFFFFF; --vc-surface-alt: #F1F1EC;
                --vc-sidebar: #FFFFFF; --vc-header: rgba(255,255,255,0.88); --vc-hover: rgba(16,16,20,0.045);
                --vc-border: #E5E5DF; --vc-border-strong: #D2D2C9; --vc-ink: #101014;
                --vc-ink-soft: #4B4B52; --vc-ink-muted: #76767E; --vc-accent: #FF5D2E;
                --vc-accent-ink: #DF4415; --vc-accent-hover: #E54B1F; --vc-accent-soft: rgba(255,93,46,0.11);
                --vc-accent-border: rgba(255,93,46,0.28); --vc-on-accent: #FFFFFF;
                --vc-success: #16A34A; --vc-warning: #B45309; --vc-danger: #DC2626;
            }
            html[data-theme="dark"] {
                --vc-canvas: #0D0D10; --vc-surface: #16161B; --vc-surface-alt: #1E1E25;
                --vc-sidebar: #121217; --vc-header: rgba(18,18,23,0.86); --vc-hover: rgba(255,255,255,0.05);
                --vc-border: rgba(255,255,255,0.08); --vc-border-strong: rgba(255,255,255,0.15); --vc-ink: #F5F5F7;
                --vc-ink-soft: #A0A0AC; --vc-ink-muted: #6E6E7A; --vc-accent: #FF5D2E;
                --vc-accent-ink: #FF6B3F; --vc-accent-hover: #E54B1F; --vc-accent-soft: rgba(255,93,46,0.14);
                --vc-accent-border: rgba(255,93,46,0.30); --vc-on-accent: #FFFFFF;
                --vc-success: #32D583; --vc-warning: #F5B942; --vc-danger: #F87171;
            }
            body { font-family: 'Plus Jakarta Sans', sans-serif; background: var(--vc-canvas); color: var(--vc-ink); }
            .font-display { font-family: 'Syne', sans-serif; }
            .font-mono, .vc-eyebrow { font-family: 'JetBrains Mono', monospace; }
            [x-cloak] { display: none !important; }
        </style>
    @endif

    <!-- AlpineJS for Interactive Drawers and Dropdowns -->
    <script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.x.x/dist/cdn.min.js"></script>
</head>
<body class="vc-admin-shell h-full antialiased selection:bg-[#FF5D2E] selection:text-white">
    @php
        $pendingSubscriptionsCount = \App\Models\Payment::where('status', \App\Models\Payment::STATUS_PENDING)->count();
        $pageHeading = $header ?? $title ?? 'Overview';
        $pageDescription = $description ?? 'VehiCare Intelligent Vehicle Diagnostics & Fleet Management';
        $adminUser = auth()->user();
        $adminName = $adminUser->name ?? 'Administrator';
        $adminRole = $adminUser->role ?? 'Admin';
        $adminInitials = strtoupper(substr($adminName, 0, 1));

        $navGroups = [
            [
                'label' => 'Main',
                'items' => [
                    [
                        'label' => 'Overview',
                        'route' => route('admin.dashboard'),
                        'active' => request()->routeIs('admin.dashboard'),
                        'icon' => 'M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z',
                    ],
                    [
                        'label' => 'Users',
                        'route' => route('admin.users.index'),
                        'active' => request()->routeIs('admin.users.*'),
                        'icon' => 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z',
                    ],
                    [
                        'label' => 'Vehicles',
                        'route' => route('admin.vehicles.index'),
                        'active' => request()->routeIs('admin.vehicles.*'),
                        'icon' => 'M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0zM13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0',
                    ],
                    [
                        'label' => 'Diagnostics',
                        'route' => route('admin.diagnostics.index'),
                        'active' => request()->routeIs('admin.diagnostics.*'),
                        'icon' => 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
                    ],
                ],
            ],
            [
                'label' => 'Services',
                'items' => [
                    [
                        'label' => 'Repair Shops',
                        'route' => route('admin.repair-shops.index'),
                        'active' => request()->routeIs('admin.repair-shops.*'),
                        'icon' => 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z',
                    ],
                    [
                        'label' => 'Repair Assistance',
                        'route' => route('admin.repair-assistance.index'),
                        'active' => request()->routeIs('admin.repair-assistance.*'),
                        'icon' => 'M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z',
                    ],
                    [
                        'label' => 'Feedback',
                        'route' => route('admin.feedback.index'),
                        'active' => request()->routeIs('admin.feedback.*'),
                        'icon' => 'M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z',
                    ],
                    [
                        'label' => 'Maintenance',
                        'route' => route('admin.maintenance.index'),
                        'active' => request()->routeIs('admin.maintenance.*'),
                        'icon' => 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
                    ],
                ],
            ],
            [
                'label' => 'Revy AI',
                'items' => [
                    [
                        'label' => 'AI Activity',
                        'route' => route('admin.ai-activity.index'),
                        'active' => request()->routeIs('admin.ai-activity.*'),
                        'icon' => 'M13 10V3L4 14h7v7l9-11h-7z',
                    ],
                    [
                        'label' => 'Reports',
                        'route' => route('admin.reports.index'),
                        'active' => request()->routeIs('admin.reports.*'),
                        'icon' => 'M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
                    ],
                ],
            ],
            [
                'label' => 'System',
                'items' => [
                    [
                        'label' => 'Admin Activity',
                        'route' => route('admin.notifications.index'),
                        'active' => request()->routeIs('admin.notifications.*'),
                        'icon' => 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9',
                        'notificationBadge' => true,
                    ],
                    [
                        'label' => 'Announcements',
                        'route' => route('admin.announcements.index'),
                        'active' => request()->routeIs('admin.announcements.*'),
                        'icon' => 'M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z',
                    ],
                    [
                        'label' => 'System Health',
                        'route' => route('admin.health.index'),
                        'active' => request()->routeIs('admin.health.*'),
                        'icon' => 'M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z',
                    ],
                    [
                        'label' => 'Admin Audit',
                        'route' => route('admin.audit.index'),
                        'active' => request()->routeIs('admin.audit.*'),
                        'icon' => 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01',
                    ],
                    [
                        'label' => 'Correction Requests',
                        'route' => route('admin.correction-requests.index'),
                        'active' => request()->routeIs('admin.correction-requests.*'),
                        'icon' => 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z',
                    ],
                    [
                        'label' => 'Subscriptions',
                        'route' => route('admin.subscriptions.index'),
                        'active' => request()->routeIs('admin.subscriptions.*'),
                        'icon' => 'M3 10h18M7 15h1m4 0h1m-7 4h12a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z',
                        'countBadge' => $pendingSubscriptionsCount,
                    ],
                    [
                        'label' => 'Admin Accounts',
                        'route' => route('admin.admins.index'),
                        'active' => request()->routeIs('admin.admins.*'),
                        'icon' => 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z',
                    ],
                    [
                        'label' => 'Settings',
                        'route' => route('admin.settings.index'),
                        'active' => request()->routeIs('admin.settings.*'),
                        'icon' => 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z',
                    ],
                ],
            ],
        ];
    @endphp

    <div class="min-h-full flex flex-col lg:flex-row" x-data="{ mobileMenuOpen: false }">

        <!-- ========================================== -->
        <!-- DESKTOP STUDIO SIDEBAR                     -->
        <!-- ========================================== -->
        <aside class="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-30 border-r" style="background-color: var(--vc-sidebar); border-color: var(--vc-border);">
            <div class="flex flex-col h-full">

                <!-- Brand Header -->
                <a href="{{ route('admin.dashboard') }}" class="flex h-[68px] items-center gap-3 px-5 border-b transition-opacity hover:opacity-90" style="border-color: var(--vc-border);">
                    <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border" style="background-color: var(--vc-surface-alt); border-color: var(--vc-border);">
                        <img src="{{ route('admin.logo') }}" alt="VehiCare logo" class="h-6 w-6 object-contain" />
                    </div>
                    <div class="min-w-0">
                        <div class="flex items-center gap-2">
                            <span class="font-display text-[15px] font-extrabold tracking-tight" style="color: var(--vc-ink);">VehiCare</span>
                            <span class="font-mono rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider" style="background-color: var(--vc-accent-soft); color: var(--vc-accent-ink); border: 1px solid var(--vc-accent-border);">ADMIN</span>
                        </div>
                        <p class="font-mono text-[9.5px] tracking-wide truncate" style="color: var(--vc-ink-muted);">Studio Control Center</p>
                    </div>
                </a>

                <!-- Grouped Navigation -->
                <nav class="flex-1 space-y-5 px-3 py-4 overflow-y-auto">
                    @foreach($navGroups as $group)
                        <div>
                            <p class="vc-eyebrow px-3 mb-2">{{ $group['label'] }}</p>
                            <div class="space-y-0.5">
                                @foreach($group['items'] as $item)
                                    <a href="{{ $item['route'] }}" class="vc-nav-item {{ $item['active'] ? 'vc-nav-item-active' : '' }} {{ !empty($item['notificationBadge']) || !empty($item['countBadge']) ? 'justify-between' : '' }}">
                                        <span class="flex items-center gap-2.5 min-w-0">
                                            <svg class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                                                <path stroke-linecap="round" stroke-linejoin="round" d="{{ $item['icon'] }}"/>
                                            </svg>
                                            <span class="truncate">{{ $item['label'] }}</span>
                                        </span>
                                        @if(!empty($item['notificationBadge']))
                                            <span data-admin-notification-badge class="hidden min-w-5 rounded-full px-1.5 py-0.5 text-center font-mono text-[10px] font-semibold leading-none text-white vc-on-accent" style="background-color: var(--vc-accent);" aria-live="polite"></span>
                                        @elseif(!empty($item['countBadge']) && $item['countBadge'] > 0)
                                            <span class="min-w-5 rounded-full px-1.5 py-0.5 text-center font-mono text-[10px] font-semibold leading-none text-white vc-on-accent" style="background-color: var(--vc-accent);">
                                                {{ $item['countBadge'] > 99 ? '99+' : $item['countBadge'] }}
                                            </span>
                                        @endif
                                    </a>
                                @endforeach
                            </div>
                        </div>
                    @endforeach
                </nav>

                <!-- Bottom Admin Account Card -->
                <div class="p-3 border-t" style="border-color: var(--vc-border);">
                    <div class="vc-subcard flex items-center justify-between gap-2 px-3 py-2.5">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-xs font-extrabold vc-on-accent" style="background-color: var(--vc-accent);">
                                {{ $adminInitials }}
                            </div>
                            <div class="min-w-0">
                                <p class="text-xs font-bold truncate" style="color: var(--vc-ink);">{{ $adminName }}</p>
                                <p class="font-mono text-[10px] truncate capitalize" style="color: var(--vc-ink-muted);">{{ $adminRole }}</p>
                            </div>
                        </div>
                        <form action="{{ route('admin.logout') }}" method="POST" class="inline shrink-0">
                            @csrf
                            <button type="submit" title="Sign out" aria-label="Sign out" class="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--vc-accent-soft)]" style="color: var(--vc-ink-muted);">
                                <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
                                </svg>
                            </button>
                        </form>
                    </div>
                </div>

            </div>
        </aside>

        <!-- ========================================== -->
        <!-- MOBILE STICKY HEADER & SLIDE-OVER DRAWER   -->
        <!-- ========================================== -->
        <header class="lg:hidden sticky top-0 z-40 flex h-14 items-center justify-between border-b px-4 backdrop-blur-md" style="background-color: var(--vc-header); border-color: var(--vc-border);">
            <div class="flex items-center gap-2.5 min-w-0">
                <button id="admin-mobile-menu-btn" @click="mobileMenuOpen = !mobileMenuOpen" class="flex h-9 w-9 items-center justify-center rounded-full border transition-colors" style="background-color: var(--vc-surface-alt); border-color: var(--vc-border); color: var(--vc-ink);" aria-label="Open navigation menu">
                    <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/>
                    </svg>
                </button>
                <a href="{{ route('admin.dashboard') }}" class="flex items-center gap-2 min-w-0">
                    <img src="{{ route('admin.logo') }}" alt="VehiCare logo" class="h-7 w-7 rounded-lg object-contain shrink-0" />
                    <span class="font-display font-extrabold text-sm tracking-tight truncate" style="color: var(--vc-ink);">VehiCare</span>
                </a>
            </div>
            <div class="flex items-center gap-2">
                <!-- Mobile Theme Toggle -->
                <button type="button" data-vc-theme-toggle class="flex h-9 w-9 items-center justify-center rounded-full border transition-colors" style="background-color: var(--vc-surface-alt); border-color: var(--vc-border); color: var(--vc-ink);" aria-label="Switch color theme" title="Switch Light / Dark mode">
                    <svg data-vc-icon-sun class="h-4 w-4 hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/>
                    </svg>
                    <svg data-vc-icon-moon class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/>
                    </svg>
                </button>
                <!-- Mobile Notification Bell -->
                <a href="{{ route('admin.notifications.index') }}" data-admin-notification-link class="relative flex h-9 w-9 items-center justify-center rounded-full border transition-colors" style="background-color: var(--vc-surface-alt); border-color: var(--vc-border); color: var(--vc-ink);" aria-label="Admin activity notifications">
                    <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
                    </svg>
                    <span data-admin-notification-badge class="hidden absolute -right-1 -top-1 min-w-4 rounded-full px-1 py-0.5 text-center font-mono text-[9px] font-bold leading-none text-white vc-on-accent" style="background-color: var(--vc-accent);" aria-live="polite"></span>
                </a>
            </div>
        </header>

        <!-- Mobile Drawer Backdrop -->
        <div
            id="admin-mobile-drawer-backdrop"
            x-show="mobileMenuOpen"
            x-cloak
            x-transition:enter="transition-opacity ease-linear duration-200"
            x-transition:enter-start="opacity-0"
            x-transition:enter-end="opacity-100"
            x-transition:leave="transition-opacity ease-linear duration-200"
            x-transition:leave-start="opacity-100"
            x-transition:leave-end="opacity-0"
            @click="mobileMenuOpen = false"
            class="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden hidden"
        ></div>

        <!-- Mobile Drawer Sidebar -->
        <aside
            id="admin-mobile-drawer"
            x-show="mobileMenuOpen"
            x-cloak
            x-transition:enter="transition ease-in-out duration-300 transform"
            x-transition:enter-start="-translate-x-full"
            x-transition:enter-end="translate-x-0"
            x-transition:leave="transition ease-in-out duration-300 transform"
            x-transition:leave-start="translate-x-0"
            x-transition:leave-end="-translate-x-full"
            class="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r shadow-2xl lg:hidden -translate-x-full"
            style="background-color: var(--vc-sidebar); border-color: var(--vc-border);"
        >
            <div class="flex h-16 items-center justify-between px-5 border-b" style="border-color: var(--vc-border);">
                <div class="flex items-center gap-2.5">
                    <img src="{{ route('admin.logo') }}" alt="VehiCare logo" class="h-8 w-8 rounded-xl object-contain" />
                    <div>
                        <div class="flex items-center gap-1.5">
                            <span class="font-display font-extrabold text-sm" style="color: var(--vc-ink);">VehiCare</span>
                            <span class="font-mono rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase" style="background-color: var(--vc-accent-soft); color: var(--vc-accent-ink);">ADMIN</span>
                        </div>
                        <p class="font-mono text-[9.5px]" style="color: var(--vc-ink-muted);">Studio Control Center</p>
                    </div>
                </div>
                <button
                    id="admin-mobile-drawer-close"
                    @click="mobileMenuOpen = false"
                    class="flex h-8 w-8 items-center justify-center rounded-full border transition-colors"
                    style="background-color: var(--vc-surface-alt); border-color: var(--vc-border); color: var(--vc-ink-soft);"
                    aria-label="Close menu"
                >
                    <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/>
                    </svg>
                </button>
            </div>

            <nav class="flex-1 space-y-5 px-3 py-4 overflow-y-auto">
                @foreach($navGroups as $group)
                    <div>
                        <p class="vc-eyebrow px-3 mb-2">{{ $group['label'] }}</p>
                        <div class="space-y-0.5">
                            @foreach($group['items'] as $item)
                                <a href="{{ $item['route'] }}" class="vc-nav-item {{ $item['active'] ? 'vc-nav-item-active' : '' }} {{ !empty($item['notificationBadge']) || !empty($item['countBadge']) ? 'justify-between' : '' }}">
                                    <span class="flex items-center gap-2.5 min-w-0">
                                        <svg class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                                            <path stroke-linecap="round" stroke-linejoin="round" d="{{ $item['icon'] }}"/>
                                        </svg>
                                        <span class="truncate">{{ $item['label'] }}</span>
                                    </span>
                                    @if(!empty($item['notificationBadge']))
                                        <span data-admin-notification-badge class="hidden min-w-5 rounded-full px-1.5 py-0.5 text-center font-mono text-[10px] font-semibold leading-none text-white vc-on-accent" style="background-color: var(--vc-accent);" aria-live="polite"></span>
                                    @elseif(!empty($item['countBadge']) && $item['countBadge'] > 0)
                                        <span class="min-w-5 rounded-full px-1.5 py-0.5 text-center font-mono text-[10px] font-semibold leading-none text-white vc-on-accent" style="background-color: var(--vc-accent);">
                                            {{ $item['countBadge'] > 99 ? '99+' : $item['countBadge'] }}
                                        </span>
                                    @endif
                                </a>
                            @endforeach
                        </div>
                    </div>
                @endforeach
            </nav>

            <div class="p-3 border-t" style="border-color: var(--vc-border);">
                <div class="vc-subcard flex items-center justify-between gap-2 px-3 py-2.5">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-xs font-extrabold vc-on-accent" style="background-color: var(--vc-accent);">
                            {{ $adminInitials }}
                        </div>
                        <div class="min-w-0">
                            <p class="text-xs font-bold truncate" style="color: var(--vc-ink);">{{ $adminName }}</p>
                            <p class="font-mono text-[10px] truncate capitalize" style="color: var(--vc-ink-muted);">{{ $adminRole }}</p>
                        </div>
                    </div>
                    <form action="{{ route('admin.logout') }}" method="POST" class="inline shrink-0">
                        @csrf
                        <button type="submit" title="Sign out" aria-label="Sign out" class="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--vc-accent-soft)]" style="color: var(--vc-ink-muted);">
                            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
                            </svg>
                        </button>
                    </form>
                </div>
            </div>
        </aside>

        <!-- ========================================== -->
        <!-- MAIN WORKSPACE AREA                        -->
        <!-- ========================================== -->
        <div class="flex-1 lg:pl-64 flex flex-col min-h-screen">

            <!-- Desktop Studio Top Bar -->
            <header class="hidden lg:flex h-[68px] items-center justify-between border-b px-6 sticky top-0 z-20 backdrop-blur-md" style="background-color: var(--vc-header); border-color: var(--vc-border);">
                <div class="min-w-0">
                    <div class="flex items-center gap-2.5">
                        <h1 class="text-lg font-extrabold tracking-tight truncate" style="color: var(--vc-ink);">{{ $pageHeading }}</h1>
                    </div>
                    <p class="text-[11.5px] truncate" style="color: var(--vc-ink-muted);">{{ $pageDescription }}</p>
                </div>

                <div class="flex items-center gap-2.5 shrink-0">
                    <!-- Studio Light / Dark Switcher Pill (Matches VehiCare Website & Mobile) -->
                    <button
                        type="button"
                        data-vc-theme-toggle
                        class="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all hover:border-[var(--vc-accent)]"
                        style="background-color: var(--vc-surface-alt); border-color: var(--vc-border); color: var(--vc-ink);"
                        aria-label="Switch Light or Dark theme"
                        title="Toggle Light / Dark mode"
                    >
                        <svg data-vc-icon-sun class="h-3.5 w-3.5 hidden" style="color: var(--vc-accent);" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/>
                        </svg>
                        <svg data-vc-icon-moon class="h-3.5 w-3.5" style="color: var(--vc-ink-soft);" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/>
                        </svg>
                        <span data-vc-theme-label class="font-mono text-[11px] uppercase tracking-wider">Dark</span>
                    </button>

                    <!-- Notifications Bell -->
                    <a
                        href="{{ route('admin.notifications.index') }}"
                        data-admin-notification-link
                        class="relative flex h-9 w-9 items-center justify-center rounded-full border transition-all hover:border-[var(--vc-accent)]"
                        style="background-color: var(--vc-surface-alt); border-color: var(--vc-border); color: var(--vc-ink-soft);"
                        aria-label="Admin activity notifications"
                        title="Admin activity notifications"
                    >
                        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
                        </svg>
                        <span data-admin-notification-badge class="hidden absolute -right-1 -top-1 min-w-5 rounded-full px-1.5 py-0.5 text-center font-mono text-[10px] font-bold leading-none text-white vc-on-accent shadow" style="background-color: var(--vc-accent);" aria-live="polite"></span>
                    </a>

                    <!-- Admin Profile Pill -->
                    <div class="flex items-center gap-2 rounded-full border py-1 pl-1.5 pr-3" style="background-color: var(--vc-surface-alt); border-color: var(--vc-border);">
                        <div class="flex h-6 w-6 items-center justify-center rounded-full font-display text-[10px] font-extrabold vc-on-accent" style="background-color: var(--vc-accent);">
                            {{ $adminInitials }}
                        </div>
                        <span class="text-xs font-bold" style="color: var(--vc-ink);">{{ $adminName }}</span>
                        <span class="h-1.5 w-1.5 rounded-full" style="background-color: var(--vc-success);" title="Online"></span>
                    </div>
                </div>
            </header>

            <!-- Mobile Page Title Strip -->
            <div class="lg:hidden px-4 pt-4 pb-1">
                <p class="vc-eyebrow">VehiCare Console</p>
                <h1 class="text-xl font-extrabold tracking-tight mt-0.5" style="color: var(--vc-ink);">{{ $pageHeading }}</h1>
                <p class="text-xs mt-0.5" style="color: var(--vc-ink-muted);">{{ $pageDescription }}</p>
            </div>

            <!-- Main Body Slot -->
            <main class="flex-1 p-4 sm:p-6 lg:px-7 lg:py-6">
                <div class="mx-auto max-w-7xl space-y-6">

                    <!-- Flash Status Alerts -->
                    @if(session('status'))
                        <div class="flex items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold" style="background-color: var(--vc-success-soft); border-color: rgba(22, 163, 74, 0.28); color: var(--vc-success);">
                            <svg class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                            </svg>
                            <span>{{ session('status') }}</span>
                        </div>
                    @endif

                    @if($errors->any())
                        <div class="rounded-2xl border px-4 py-3 text-xs" style="background-color: var(--vc-danger-soft); border-color: rgba(220, 38, 38, 0.28); color: var(--vc-danger);">
                            <p class="font-bold mb-1">Please address the issues below:</p>
                            <ul class="list-disc list-inside space-y-1 text-[11px]">
                                @foreach($errors->all() as $error)
                                    <li>{{ $error }}</li>
                                @endforeach
                            </ul>
                        </div>
                    @endif

                    {{ $slot }}
                </div>
            </main>

            <!-- Studio Footer -->
            <footer class="border-t px-6 py-4" style="border-color: var(--vc-border); background-color: var(--vc-surface);">
                <div class="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px]" style="color: var(--vc-ink-muted);">
                    <p>&copy; {{ date('Y') }} <span class="font-display font-bold" style="color: var(--vc-ink);">VehiCare</span> Automotive AI Platform. All rights reserved.</p>
                    <p class="font-mono text-[10px] uppercase tracking-wider">Studio Admin Console</p>
                </div>
            </footer>

        </div>
    </div>

    <script>
        // VehiCare Studio Light / Dark Theme Controller
        (() => {
            const STORAGE_KEY = 'vehicare-admin-theme';

            const getTheme = () => document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';

            const syncToggleUI = (theme) => {
                const isDark = theme === 'dark';
                document.querySelectorAll('[data-vc-icon-sun]').forEach(el => el.classList.toggle('hidden', !isDark));
                document.querySelectorAll('[data-vc-icon-moon]').forEach(el => el.classList.toggle('hidden', isDark));
                document.querySelectorAll('[data-vc-theme-label]').forEach(el => {
                    el.textContent = isDark ? 'Light' : 'Dark';
                });
                document.querySelectorAll('[data-vc-theme-current]').forEach(el => {
                    el.textContent = isDark ? 'STUDIO DARK' : 'STUDIO LIGHT';
                });
            };

            const applyTheme = (theme) => {
                const next = theme === 'dark' ? 'dark' : 'light';
                document.documentElement.setAttribute('data-theme', next);
                try {
                    localStorage.setItem(STORAGE_KEY, next);
                } catch (e) {}
                syncToggleUI(next);
                window.dispatchEvent(new CustomEvent('vehicare:themechange', { detail: { theme: next } }));
            };

            window.vehicareAdminTheme = {
                get: getTheme,
                set: applyTheme,
                toggle: () => applyTheme(getTheme() === 'dark' ? 'light' : 'dark'),
            };

            syncToggleUI(getTheme());

            document.addEventListener('click', (e) => {
                const trigger = e.target.closest('[data-vc-theme-toggle]');
                if (trigger) {
                    e.preventDefault();
                    window.vehicareAdminTheme.toggle();
                }
            });
        })();

        // Admin Unread Notifications Poller
        (() => {
            const badges = document.querySelectorAll('[data-admin-notification-badge]');
            const notificationLinks = document.querySelectorAll('[data-admin-notification-link]');
            const unreadCountUrl = @json(route('admin.notifications.unread-count'));

            const refreshUnreadCount = async () => {
                try {
                    const response = await fetch(unreadCountUrl, {
                        credentials: 'same-origin',
                        headers: { Accept: 'application/json' },
                        cache: 'no-store',
                    });

                    if (!response.ok) {
                        throw new Error(`Unread count request failed (${response.status}).`);
                    }

                    const result = await response.json();
                    const count = Number(result.unread_count);

                    if (!Number.isInteger(count) || count < 0) {
                        throw new Error('Unread count response was invalid.');
                    }

                    badges.forEach(badge => {
                        badge.textContent = count > 99 ? '99+' : String(count);
                        badge.classList.toggle('hidden', count === 0);
                    });
                    notificationLinks.forEach(link => {
                        const label = count > 0
                            ? `Admin activity notifications, ${count} unread`
                            : 'Admin activity notifications';
                        link.setAttribute('aria-label', label);
                        link.title = label;
                    });
                } catch (error) {
                    console.warn('[AdminNotifications] Unable to refresh unread count:', error);
                }
            };

            refreshUnreadCount();
            window.setInterval(refreshUnreadCount, 10000);
            window.addEventListener('focus', refreshUnreadCount);
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') {
                    refreshUnreadCount();
                }
            });
        })();

        // Mobile Drawer Controller (Vanilla JS fallback for immediate responsiveness)
        (() => {
            const menuBtn = document.getElementById('admin-mobile-menu-btn');
            const closeBtn = document.getElementById('admin-mobile-drawer-close');
            const backdrop = document.getElementById('admin-mobile-drawer-backdrop');
            const drawer = document.getElementById('admin-mobile-drawer');

            const openDrawer = () => {
                if (drawer && backdrop) {
                    backdrop.classList.remove('hidden');
                    drawer.classList.remove('-translate-x-full');
                    drawer.classList.add('translate-x-0');
                    document.body.classList.add('overflow-hidden');
                }
            };

            const closeDrawer = () => {
                if (drawer && backdrop) {
                    drawer.classList.remove('translate-x-0');
                    drawer.classList.add('-translate-x-full');
                    backdrop.classList.add('hidden');
                    document.body.classList.remove('overflow-hidden');
                }
            };

            menuBtn?.addEventListener('click', (e) => {
                e.stopPropagation();
                openDrawer();
            });
            closeBtn?.addEventListener('click', closeDrawer);
            backdrop?.addEventListener('click', closeDrawer);

            window.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') closeDrawer();
            });
        })();
    </script>
</body>
</html>
