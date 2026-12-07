<!DOCTYPE html>
<html lang="en" class="h-full" data-theme="light">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ isset($header) ? strip_tags($header) . ' — VehiCare' : 'VehiCare Admin' }}</title>

    <script>
        (function () {
            try {
                var saved = localStorage.getItem('vehicare-admin-theme');
                document.documentElement.setAttribute('data-theme', saved === 'dark' ? 'dark' : 'light');
            } catch (e) {
                document.documentElement.setAttribute('data-theme', 'light');
            }
        })();
    </script>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Syne:wght@700;800&display=swap" rel="stylesheet">

    @if (file_exists(public_path('build/manifest.json')) || file_exists(public_path('hot')))
        @vite(['resources/css/app.css'])
    @else
        <script src="https://cdn.tailwindcss.com"></script>
    @endif

    <script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.x.x/dist/cdn.min.js"></script>
</head>
<body class="vc-admin-shell h-full antialiased selection:bg-[#FF5D2E] selection:text-white">
    @php
        $pendingSubscriptionsCount = \App\Models\Payment::where('status', \App\Models\Payment::STATUS_PENDING)->count();
        $pageHeading = $header ?? $title ?? 'Overview';
        $pageDescription = $description ?? null;
        $adminUser = auth()->user();
        $adminName = $adminUser->name ?? 'Admin';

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
                        'label' => 'Subscriptions',
                        'route' => route('admin.subscriptions.index'),
                        'active' => request()->routeIs('admin.subscriptions.*'),
                        'icon' => 'M3 10h18M7 15h1m4 0h1m-7 4h12a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z',
                        'countBadge' => $pendingSubscriptionsCount,
                    ],
                    [
                        'label' => 'Corrections',
                        'route' => route('admin.correction-requests.index'),
                        'active' => request()->routeIs('admin.correction-requests.*'),
                        'icon' => 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z',
                    ],
                    [
                        'label' => 'Activity',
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
                        'label' => 'Health',
                        'route' => route('admin.health.index'),
                        'active' => request()->routeIs('admin.health.*'),
                        'icon' => 'M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z',
                    ],
                    [
                        'label' => 'Audit Log',
                        'route' => route('admin.audit.index'),
                        'active' => request()->routeIs('admin.audit.*'),
                        'icon' => 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01',
                    ],
                    [
                        'label' => 'Admins',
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

        <!-- DESKTOP MINIMAL SIDEBAR -->
        <aside class="hidden lg:flex lg:w-56 lg:flex-col lg:fixed lg:inset-y-0 z-30 border-r" style="background-color: var(--vc-sidebar); border-color: var(--vc-border);">
            <div class="flex flex-col h-full">

                <!-- Clean Brand Mark -->
                <a href="{{ route('admin.dashboard') }}" class="flex h-16 items-center gap-2.5 px-5 transition-opacity hover:opacity-80">
                    <img src="{{ route('admin.logo') }}" alt="VehiCare" class="h-7 w-7 object-contain" />
                    <span class="font-display text-[15px] font-extrabold tracking-tight" style="color: var(--vc-ink);">VehiCare</span>
                </a>

                <!-- Quiet Grouped Navigation -->
                <nav class="flex-1 space-y-6 px-3 py-3 overflow-y-auto">
                    @foreach($navGroups as $group)
                        <div>
                            <p class="px-2.5 mb-1.5 text-[10.5px] font-medium" style="color: var(--vc-ink-muted);">{{ $group['label'] }}</p>
                            <div class="space-y-0.5">
                                @foreach($group['items'] as $item)
                                    <a href="{{ $item['route'] }}" class="vc-nav-item {{ $item['active'] ? 'vc-nav-item-active' : '' }} {{ !empty($item['notificationBadge']) || !empty($item['countBadge']) ? 'justify-between' : '' }}">
                                        <span class="flex items-center gap-2.5 min-w-0">
                                            <svg class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                                                <path stroke-linecap="round" stroke-linejoin="round" d="{{ $item['icon'] }}"/>
                                            </svg>
                                            <span class="truncate">{{ $item['label'] }}</span>
                                        </span>
                                        @if(!empty($item['notificationBadge']))
                                            <span data-admin-notification-badge class="hidden font-mono text-[10px] font-semibold" style="color: var(--vc-accent-ink);" aria-live="polite"></span>
                                        @elseif(!empty($item['countBadge']) && $item['countBadge'] > 0)
                                            <span class="font-mono text-[10px] font-semibold" style="color: var(--vc-accent-ink);">
                                                {{ $item['countBadge'] > 99 ? '99+' : $item['countBadge'] }}
                                            </span>
                                        @endif
                                    </a>
                                @endforeach
                            </div>
                        </div>
                    @endforeach
                </nav>

                <!-- Quiet Footer Profile -->
                <div class="px-4 py-3.5 border-t flex items-center justify-between gap-2" style="border-color: var(--vc-border);">
                    <span class="text-xs font-medium truncate" style="color: var(--vc-ink-soft);">{{ $adminName }}</span>
                    <form action="{{ route('admin.logout') }}" method="POST" class="inline shrink-0">
                        @csrf
                        <button type="submit" title="Sign out" aria-label="Sign out" class="p-1.5 rounded-full transition-colors hover:bg-[var(--vc-hover)] cursor-pointer" style="color: var(--vc-ink-muted);">
                            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
                            </svg>
                        </button>
                    </form>
                </div>

            </div>
        </aside>

        <!-- MOBILE TOP BAR -->
        <header class="lg:hidden sticky top-0 z-40 flex h-14 items-center justify-between border-b px-4 backdrop-blur-md" style="background-color: var(--vc-header); border-color: var(--vc-border);">
            <div class="flex items-center gap-2.5">
                <button id="admin-mobile-menu-btn" @click="mobileMenuOpen = !mobileMenuOpen" class="p-1.5 rounded-full" style="color: var(--vc-ink);" aria-label="Open menu">
                    <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/>
                    </svg>
                </button>
                <a href="{{ route('admin.dashboard') }}" class="flex items-center gap-2">
                    <img src="{{ route('admin.logo') }}" alt="VehiCare" class="h-6 w-6 object-contain" />
                    <span class="font-display font-extrabold text-sm" style="color: var(--vc-ink);">VehiCare</span>
                </a>
            </div>
            <div class="flex items-center gap-1">
                <button type="button" data-vc-theme-toggle class="p-2 rounded-full transition-colors hover:bg-[var(--vc-hover)]" style="color: var(--vc-ink-soft);" aria-label="Toggle theme">
                    <svg data-vc-icon-sun class="h-4 w-4 hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/>
                    </svg>
                    <svg data-vc-icon-moon class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/>
                    </svg>
                </button>
                <a href="{{ route('admin.notifications.index') }}" data-admin-notification-link class="relative p-2 rounded-full transition-colors hover:bg-[var(--vc-hover)]" style="color: var(--vc-ink-soft);" aria-label="Notifications">
                    <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
                    </svg>
                    <span data-admin-notification-badge class="hidden absolute right-1.5 top-1.5 h-2 w-2 rounded-full" style="background-color: var(--vc-accent);" aria-live="polite"></span>
                </a>
            </div>
        </header>

        <!-- MOBILE DRAWER BACKDROP -->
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
            class="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs lg:hidden hidden"
        ></div>

        <!-- MOBILE DRAWER -->
        <aside
            id="admin-mobile-drawer"
            x-show="mobileMenuOpen"
            x-cloak
            x-transition:enter="transition ease-in-out duration-250 transform"
            x-transition:enter-start="-translate-x-full"
            x-transition:enter-end="translate-x-0"
            x-transition:leave="transition ease-in-out duration-250 transform"
            x-transition:leave-start="translate-x-0"
            x-transition:leave-end="-translate-x-full"
            class="fixed inset-y-0 left-0 z-50 flex w-64 max-w-[82vw] flex-col border-r lg:hidden -translate-x-full"
            style="background-color: var(--vc-surface); border-color: var(--vc-border);"
        >
            <div class="flex h-14 items-center justify-between px-5 border-b" style="border-color: var(--vc-border);">
                <div class="flex items-center gap-2">
                    <img src="{{ route('admin.logo') }}" alt="VehiCare" class="h-6 w-6 object-contain" />
                    <span class="font-display font-extrabold text-sm" style="color: var(--vc-ink);">VehiCare</span>
                </div>
                <button id="admin-mobile-drawer-close" @click="mobileMenuOpen = false" class="p-1.5 rounded-full" style="color: var(--vc-ink-muted);" aria-label="Close menu">
                    <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/>
                    </svg>
                </button>
            </div>

            <nav class="flex-1 space-y-5 px-3 py-4 overflow-y-auto">
                @foreach($navGroups as $group)
                    <div>
                        <p class="px-2.5 mb-1.5 text-[10.5px] font-medium" style="color: var(--vc-ink-muted);">{{ $group['label'] }}</p>
                        <div class="space-y-0.5">
                            @foreach($group['items'] as $item)
                                <a href="{{ $item['route'] }}" class="vc-nav-item {{ $item['active'] ? 'vc-nav-item-active' : '' }} {{ !empty($item['notificationBadge']) || !empty($item['countBadge']) ? 'justify-between' : '' }}">
                                    <span class="flex items-center gap-2.5 min-w-0">
                                        <svg class="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                                            <path stroke-linecap="round" stroke-linejoin="round" d="{{ $item['icon'] }}"/>
                                        </svg>
                                        <span class="truncate">{{ $item['label'] }}</span>
                                    </span>
                                    @if(!empty($item['notificationBadge']))
                                        <span data-admin-notification-badge class="hidden font-mono text-[10px] font-semibold" style="color: var(--vc-accent-ink);" aria-live="polite"></span>
                                    @elseif(!empty($item['countBadge']) && $item['countBadge'] > 0)
                                        <span class="font-mono text-[10px] font-semibold" style="color: var(--vc-accent-ink);">
                                            {{ $item['countBadge'] > 99 ? '99+' : $item['countBadge'] }}
                                        </span>
                                    @endif
                                </a>
                            @endforeach
                        </div>
                    </div>
                @endforeach
            </nav>

            <div class="px-4 py-3.5 border-t flex items-center justify-between" style="border-color: var(--vc-border);">
                <span class="text-xs font-medium truncate" style="color: var(--vc-ink-soft);">{{ $adminName }}</span>
                <form action="{{ route('admin.logout') }}" method="POST" class="inline">
                    @csrf
                    <button type="submit" class="text-xs font-medium transition-colors" style="color: var(--vc-accent-ink);">Sign out</button>
                </form>
            </div>
        </aside>

        <!-- MAIN WORKSPACE -->
        <div class="flex-1 lg:pl-56 flex flex-col min-h-screen">

            <!-- Quiet Desktop Utility Strip -->
            <div class="hidden lg:flex h-14 items-center justify-end gap-1 px-8 sticky top-0 z-20 backdrop-blur-md" style="background-color: var(--vc-header);">
                <button
                    type="button"
                    data-vc-theme-toggle
                    class="p-2 rounded-full transition-colors hover:bg-[var(--vc-hover)] cursor-pointer"
                    style="color: var(--vc-ink-soft);"
                    aria-label="Toggle Light or Dark mode"
                    title="Switch appearance"
                >
                    <svg data-vc-icon-sun class="h-4 w-4 hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/>
                    </svg>
                    <svg data-vc-icon-moon class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/>
                    </svg>
                </button>

                <a
                    href="{{ route('admin.notifications.index') }}"
                    data-admin-notification-link
                    class="relative p-2 rounded-full transition-colors hover:bg-[var(--vc-hover)]"
                    style="color: var(--vc-ink-soft);"
                    aria-label="Admin activity notifications"
                    title="Admin activity"
                >
                    <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
                    </svg>
                    <span data-admin-notification-badge class="hidden absolute right-1 top-1 min-w-4 rounded-full px-1 text-center font-mono text-[9px] font-semibold leading-4 text-white vc-on-accent" style="background-color: var(--vc-accent);" aria-live="polite"></span>
                </a>
            </div>

            <!-- Open Canvas Body -->
            <main class="flex-1 px-4 sm:px-8 pt-2 pb-12">
                <div class="mx-auto max-w-6xl space-y-7">

                    <!-- Open Editorial Page Heading (Mobile-Inspired) -->
                    <header class="pt-1">
                        <h1 class="text-2xl sm:text-[28px] font-bold tracking-tight leading-tight" style="color: var(--vc-ink);">{{ $pageHeading }}</h1>
                        @if($pageDescription)
                            <p class="mt-1 text-xs sm:text-[13px]" style="color: var(--vc-ink-muted);">{{ $pageDescription }}</p>
                        @endif
                    </header>

                    <!-- Flash Messages -->
                    @if(session('status'))
                        <div class="rounded-xl border px-4 py-3 text-xs font-medium" style="background-color: var(--vc-success-soft); border-color: rgba(22, 163, 74, 0.22); color: var(--vc-success);">
                            {{ session('status') }}
                        </div>
                    @endif

                    @if($errors->any())
                        <div class="rounded-xl border px-4 py-3 text-xs" style="background-color: var(--vc-danger-soft); border-color: rgba(220, 38, 38, 0.22); color: var(--vc-danger);">
                            <ul class="list-disc list-inside space-y-1">
                                @foreach($errors->all() as $error)
                                    <li>{{ $error }}</li>
                                @endforeach
                            </ul>
                        </div>
                    @endif

                    {{ $slot }}
                </div>
            </main>

        </div>
    </div>

    <!-- Global Custom Admin Confirmation Modal -->
    <div id="vcConfirmModal" role="dialog" aria-modal="true" aria-labelledby="vcConfirmTitle"
         class="fixed inset-0 z-[70] hidden bg-black/55 backdrop-blur-xs items-center justify-center p-4">
        <div class="vc-surface w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div class="flex items-center justify-between pb-3 border-b" style="border-color: var(--vc-border);">
                <div class="flex items-center gap-2.5 min-w-0">
                    <span id="vcConfirmToneDot" class="h-2.5 w-2.5 rounded-full shrink-0" style="background-color: var(--vc-accent);"></span>
                    <h3 id="vcConfirmTitle" class="text-sm font-semibold truncate" style="color: var(--vc-ink);">Confirm action</h3>
                </div>
                <button id="vcConfirmClose" type="button" class="text-lg leading-none cursor-pointer px-1" style="color: var(--vc-ink-muted);" aria-label="Close">&times;</button>
            </div>
            <p id="vcConfirmMessage" class="text-xs leading-relaxed" style="color: var(--vc-ink-soft);"></p>
            <div class="flex justify-end gap-2.5 pt-2">
                <button id="vcConfirmCancel" type="button" class="vc-btn-ghost px-4 py-2 text-xs cursor-pointer">Cancel</button>
                <button id="vcConfirmAccept" type="button" class="vc-btn-primary px-4 py-2 text-xs cursor-pointer">Confirm</button>
            </div>
        </div>
    </div>

    <script>
        // VehiCare Theme Controller
        (() => {
            const STORAGE_KEY = 'vehicare-admin-theme';
            const getTheme = () => document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';

            const syncToggleUI = (theme) => {
                const isDark = theme === 'dark';
                document.querySelectorAll('[data-vc-icon-sun]').forEach(el => el.classList.toggle('hidden', !isDark));
                document.querySelectorAll('[data-vc-icon-moon]').forEach(el => el.classList.toggle('hidden', isDark));
                document.querySelectorAll('[data-vc-theme-current]').forEach(el => {
                    el.textContent = isDark ? 'Dark' : 'Light';
                });
            };

            const applyTheme = (theme) => {
                const next = theme === 'dark' ? 'dark' : 'light';
                document.documentElement.setAttribute('data-theme', next);
                try { localStorage.setItem(STORAGE_KEY, next); } catch (e) {}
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
                if (e.target.closest('[data-vc-theme-toggle]')) {
                    e.preventDefault();
                    window.vehicareAdminTheme.toggle();
                }
            });
        })();

        // Unread Notifications Poller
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
                    if (!response.ok) return;

                    const result = await response.json();
                    const count = Number(result.unread_count);
                    if (!Number.isInteger(count) || count < 0) return;

                    badges.forEach(badge => {
                        if (!badge.classList.contains('h-2')) {
                            badge.textContent = count > 99 ? '99+' : String(count);
                        }
                        badge.classList.toggle('hidden', count === 0);
                    });
                    notificationLinks.forEach(link => {
                        const label = count > 0 ? `Admin activity, ${count} unread` : 'Admin activity';
                        link.setAttribute('aria-label', label);
                        link.title = label;
                    });
                } catch (error) {
                    console.warn('[AdminNotifications]', error);
                }
            };

            refreshUnreadCount();
            window.setInterval(refreshUnreadCount, 10000);
            window.addEventListener('focus', refreshUnreadCount);
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') refreshUnreadCount();
            });
        })();

        // Mobile Drawer Controller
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

            menuBtn?.addEventListener('click', (e) => { e.stopPropagation(); openDrawer(); });
            closeBtn?.addEventListener('click', closeDrawer);
            backdrop?.addEventListener('click', closeDrawer);
            window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });
        })();

        // Global Custom Confirmation Modal (replaces native browser confirm())
        (() => {
            const modal = document.getElementById('vcConfirmModal');
            if (!modal) return;

            const titleEl = document.getElementById('vcConfirmTitle');
            const messageEl = document.getElementById('vcConfirmMessage');
            const confirmBtn = document.getElementById('vcConfirmAccept');
            const cancelBtn = document.getElementById('vcConfirmCancel');
            const closeBtn = document.getElementById('vcConfirmClose');
            const badgeDot = document.getElementById('vcConfirmToneDot');

            let activeResolve = null;

            const toneColors = {
                danger: 'var(--vc-danger)',
                success: 'var(--vc-success)',
                warning: 'var(--vc-warning)',
                primary: 'var(--vc-accent)',
            };

            const inferTone = (message, explicitTone) => {
                if (explicitTone && toneColors[explicitTone]) return explicitTone;
                const text = String(message || '').toLowerCase();
                if (/\b(delete|remove|revoke|disable|suspend|archive|reject|decline)\b/.test(text)) return 'danger';
                if (/\b(approve|grant|complete|activate|enable)\b/.test(text)) return 'success';
                return 'primary';
            };

            const closeModal = (accepted) => {
                modal.classList.add('hidden');
                modal.classList.remove('flex');
                window.vcConfirmOpen = false;
                const resolve = activeResolve;
                activeResolve = null;
                if (resolve) resolve(accepted);
            };

            window.vcConfirm = ({
                title = 'Confirm action',
                message = 'Are you sure you want to continue?',
                confirmLabel = 'Confirm',
                cancelLabel = 'Cancel',
                tone = null,
            } = {}) => new Promise((resolve) => {
                if (activeResolve) activeResolve(false);
                activeResolve = resolve;
                window.vcConfirmOpen = true;

                const resolvedTone = inferTone(message, tone);
                const accentColor = toneColors[resolvedTone] || toneColors.primary;

                titleEl.textContent = title;
                messageEl.textContent = message;
                confirmBtn.textContent = confirmLabel;
                cancelBtn.textContent = cancelLabel;
                confirmBtn.style.backgroundColor = accentColor;
                if (badgeDot) badgeDot.style.backgroundColor = accentColor;

                modal.classList.remove('hidden');
                modal.classList.add('flex');
                confirmBtn.focus();
            });

            confirmBtn.addEventListener('click', () => closeModal(true));
            cancelBtn.addEventListener('click', () => closeModal(false));
            closeBtn.addEventListener('click', () => closeModal(false));
            modal.addEventListener('click', (e) => {
                if (e.target === modal) closeModal(false);
            });
            window.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && window.vcConfirmOpen) {
                    closeModal(false);
                }
            });

            // Intercept any <form data-confirm="..."> submission
            document.addEventListener('submit', (e) => {
                const form = e.target;
                if (!(form instanceof HTMLFormElement)) return;
                const message = form.dataset.confirm;
                if (!message || form.dataset.vcConfirmed === '1') return;

                e.preventDefault();
                e.stopImmediatePropagation();

                const title = form.dataset.confirmTitle || 'Confirm action';
                const confirmLabel = form.dataset.confirmLabel || 'Confirm';
                const tone = form.dataset.confirmTone || null;

                window.vcConfirm({ title, message, confirmLabel, tone }).then((accepted) => {
                    if (!accepted) return;
                    form.dataset.vcConfirmed = '1';
                    form.submit();
                });
            }, true);
        })();
    </script>
</body>
</html>
