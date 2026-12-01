<!DOCTYPE html>
<html lang="en" class="h-full" data-theme="light">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Admin Sign In — VehiCare Studio</title>

    <!-- Prevent Theme Flash Before Paint -->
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

    <!-- Google Fonts: Syne, Plus Jakarta Sans & JetBrains Mono -->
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
                --vc-border: #E5E5DF; --vc-ink: #101014; --vc-ink-soft: #4B4B52;
                --vc-ink-muted: #76767E; --vc-accent: #FF5D2E; --vc-accent-hover: #E54B1F;
                --vc-accent-soft: rgba(255,93,46,0.11); --vc-danger: #DC2626; --vc-danger-soft: rgba(220,38,38,0.10);
            }
            html[data-theme="dark"] {
                --vc-canvas: #0D0D10; --vc-surface: #16161B; --vc-surface-alt: #1E1E25;
                --vc-border: rgba(255,255,255,0.08); --vc-ink: #F5F5F7; --vc-ink-soft: #A0A0AC;
                --vc-ink-muted: #6E6E7A; --vc-accent: #FF5D2E; --vc-accent-hover: #E54B1F;
                --vc-accent-soft: rgba(255,93,46,0.14); --vc-danger: #F87171; --vc-danger-soft: rgba(248,113,113,0.12);
            }
            body { font-family: 'Plus Jakarta Sans', sans-serif; background: var(--vc-canvas); color: var(--vc-ink); }
            .font-display { font-family: 'Syne', sans-serif; }
            .font-mono, .vc-eyebrow { font-family: 'JetBrains Mono', monospace; }
        </style>
    @endif
</head>
<body class="min-h-full antialiased selection:bg-[#FF5D2E] selection:text-white flex flex-col justify-between p-4 sm:p-6" style="background-color: var(--vc-canvas); color: var(--vc-ink);">

    <!-- Top Utility Bar -->
    <div class="w-full max-w-4xl mx-auto flex items-center justify-between py-2">
        <div class="flex items-center gap-2.5">
            <img src="{{ route('admin.logo') }}" alt="VehiCare logo" class="h-8 w-8 rounded-xl object-contain" />
            <span class="font-display font-extrabold text-base tracking-tight" style="color: var(--vc-ink);">VehiCare</span>
            <span class="font-mono rounded-full px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider" style="background-color: var(--vc-accent-soft); color: var(--vc-accent-ink, #FF5D2E);">Studio Admin</span>
        </div>

        <button
            type="button"
            id="login-theme-toggle"
            class="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all hover:border-[#FF5D2E]"
            style="background-color: var(--vc-surface); border-color: var(--vc-border); color: var(--vc-ink);"
            aria-label="Switch Light or Dark theme"
        >
            <svg id="login-icon-sun" class="h-3.5 w-3.5 hidden text-[#FF5D2E]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/>
            </svg>
            <svg id="login-icon-moon" class="h-3.5 w-3.5" style="color: var(--vc-ink-soft);" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/>
            </svg>
            <span id="login-theme-label" class="font-mono text-[10.5px] uppercase tracking-wider">Dark</span>
        </button>
    </div>

    <!-- Main Split Studio Auth Card -->
    <main class="w-full max-w-4xl mx-auto my-6">
        <div class="grid md:grid-cols-12 overflow-hidden rounded-3xl border" style="background-color: var(--vc-surface); border-color: var(--vc-border); box-shadow: var(--vc-shadow-md);">

            <!-- Left Editorial Architectural Panel -->
            <div class="hidden md:flex md:col-span-5 flex-col justify-between p-8 relative overflow-hidden" style="background: linear-gradient(160deg, #16161C 0%, #0E0E12 100%); color: #F5F5F7;">
                <!-- Subtle Studio Orange Ambient Glow -->
                <div class="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full opacity-25 blur-3xl" style="background: radial-gradient(circle, #FF5D2E 0%, transparent 70%);"></div>

                <div class="relative z-10 space-y-5">
                    <span class="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#C8F550]">
                        <span class="h-1.5 w-1.5 rounded-full bg-[#C8F550]"></span>
                        Control Center
                    </span>

                    <div class="space-y-1">
                        <p class="text-2xl font-light tracking-tight text-white/60 leading-tight">Fleet &amp; AI</p>
                        <h2 class="font-display text-3xl font-extrabold tracking-tight text-white leading-none">operations.</h2>
                    </div>

                    <p class="text-xs leading-relaxed text-white/65">
                        Monitor Revy AI diagnostics, verify subscription payments, manage repair shop partners, and oversee connected vehicles from one unified console.
                    </p>
                </div>

                <!-- Revy Mascot Studio Showcase -->
                <div class="relative z-10 my-6 flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur-sm">
                    <img src="{{ asset('images/revy/rev_wave.png') }}" alt="Revy mascot" class="h-14 w-14 shrink-0 object-contain drop-shadow-md" />
                    <div class="min-w-0">
                        <p class="text-xs font-bold text-white">Revy AI Engine</p>
                        <p class="text-[11px] text-white/60 leading-snug mt-0.5">Live multi-modal telemetry &amp; fleet insights synced with the mobile app.</p>
                    </div>
                </div>

                <!-- Bottom Feature Chips -->
                <div class="relative z-10 flex flex-wrap gap-1.5">
                    <span class="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-wider text-white/70">Diagnostics</span>
                    <span class="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-wider text-white/70">Subscriptions</span>
                    <span class="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-wider text-white/70">Shop Map</span>
                </div>
            </div>

            <!-- Right Sign-In Form Panel -->
            <div class="md:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
                <div class="max-w-sm w-full mx-auto space-y-6">

                    <div class="space-y-1.5">
                        <p class="vc-eyebrow">Administrator Access</p>
                        <h1 class="text-2xl font-extrabold tracking-tight" style="color: var(--vc-ink);">Sign in to console</h1>
                        <p class="text-xs leading-relaxed" style="color: var(--vc-ink-soft);">Enter your administrator credentials to manage the VehiCare platform.</p>
                    </div>

                    @if($errors->any())
                        <div class="rounded-2xl border p-3.5 text-xs" style="background-color: var(--vc-danger-soft); border-color: rgba(220, 38, 38, 0.28); color: var(--vc-danger);">
                            <ul class="list-disc list-inside space-y-1 text-[11px] font-medium">
                                @foreach($errors->all() as $error)
                                    <li>{{ $error }}</li>
                                @endforeach
                            </ul>
                        </div>
                    @endif

                    <form action="{{ route('admin.login.submit') }}" method="POST" class="space-y-4">
                        @csrf

                        <div>
                            <label for="email" class="vc-eyebrow block mb-1.5">Email Address</label>
                            <input
                                id="email"
                                type="email"
                                name="email"
                                value="{{ old('email') }}"
                                required
                                autofocus
                                autocomplete="email"
                                placeholder="admin@vehicare.com"
                                class="w-full rounded-2xl border px-4 py-3 text-sm outline-none transition"
                                style="background-color: var(--vc-surface-alt); border-color: var(--vc-border); color: var(--vc-ink);"
                            />
                        </div>

                        <div>
                            <label for="password" class="vc-eyebrow block mb-1.5">Password</label>
                            <div class="relative">
                                <input
                                    id="password"
                                    type="password"
                                    name="password"
                                    required
                                    autocomplete="current-password"
                                    placeholder="Enter your password"
                                    class="w-full rounded-2xl border px-4 py-3 pr-11 text-sm outline-none transition"
                                    style="background-color: var(--vc-surface-alt); border-color: var(--vc-border); color: var(--vc-ink);"
                                />
                                <button
                                    type="button"
                                    id="toggle-password-visibility"
                                    class="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full transition-colors"
                                    style="color: var(--vc-ink-muted);"
                                    aria-label="Toggle password visibility"
                                >
                                    <svg id="eye-open" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                        <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                                        <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                                    </svg>
                                    <svg id="eye-closed" class="h-4 w-4 hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                        <path stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>
                                    </svg>
                                </button>
                            </div>
                        </div>

                        <div class="flex items-center justify-between pt-0.5 text-xs" style="color: var(--vc-ink-soft);">
                            <label class="flex items-center gap-2 cursor-pointer select-none">
                                <input type="checkbox" name="remember" class="h-4 w-4 rounded accent-[#FF5D2E]" />
                                <span>Keep me signed in</span>
                            </label>
                            <span class="font-mono text-[10px]" style="color: var(--vc-ink-muted);">TLS Protected</span>
                        </div>

                        <button type="submit" class="vc-btn-primary w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-xs tracking-wide cursor-pointer">
                            <span>Sign In to Console</span>
                            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3"/>
                            </svg>
                        </button>
                    </form>

                </div>
            </div>
        </div>
    </main>

    <!-- Bottom Legal Note -->
    <footer class="w-full max-w-4xl mx-auto text-center py-2">
        <p class="font-mono text-[10px] tracking-wider uppercase" style="color: var(--vc-ink-muted);">
            &copy; {{ date('Y') }} VehiCare Automotive AI Platform &bull; Authorized Administrators Only
        </p>
    </footer>

    <script>
        (function () {
            const STORAGE_KEY = 'vehicare-admin-theme';
            const toggleBtn = document.getElementById('login-theme-toggle');
            const sun = document.getElementById('login-icon-sun');
            const moon = document.getElementById('login-icon-moon');
            const label = document.getElementById('login-theme-label');

            function sync(theme) {
                const isDark = theme === 'dark';
                sun?.classList.toggle('hidden', !isDark);
                moon?.classList.toggle('hidden', isDark);
                if (label) label.textContent = isDark ? 'Light' : 'Dark';
            }

            sync(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

            toggleBtn?.addEventListener('click', function () {
                const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
                document.documentElement.setAttribute('data-theme', next);
                try { localStorage.setItem(STORAGE_KEY, next); } catch (e) {}
                sync(next);
            });

            const pwInput = document.getElementById('password');
            const pwBtn = document.getElementById('toggle-password-visibility');
            const eyeOpen = document.getElementById('eye-open');
            const eyeClosed = document.getElementById('eye-closed');

            pwBtn?.addEventListener('click', function () {
                if (!pwInput) return;
                const showing = pwInput.type === 'text';
                pwInput.type = showing ? 'password' : 'text';
                eyeOpen?.classList.toggle('hidden', !showing);
                eyeClosed?.classList.toggle('hidden', showing);
            });
        })();
    </script>
</body>
</html>
