<!DOCTYPE html>
<html lang="en" class="h-full" data-theme="light">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Sign in — VehiCare Admin</title>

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
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Syne:wght@700;800&display=swap" rel="stylesheet">

    @if (file_exists(public_path('build/manifest.json')) || file_exists(public_path('hot')))
        @vite(['resources/css/app.css'])
    @else
        <script src="https://cdn.tailwindcss.com"></script>
    @endif
</head>
<body class="min-h-full antialiased selection:bg-[#FF5D2E] selection:text-white flex flex-col justify-between p-5" style="background-color: var(--vc-canvas); color: var(--vc-ink);">

    <!-- Subtle Theme Toggle -->
    <div class="flex justify-end">
        <button
            type="button"
            id="login-theme-toggle"
            class="p-2 rounded-full transition-colors hover:bg-[var(--vc-hover)] cursor-pointer"
            style="color: var(--vc-ink-soft);"
            aria-label="Switch Light or Dark theme"
        >
            <svg id="login-icon-sun" class="h-4 w-4 hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/>
            </svg>
            <svg id="login-icon-moon" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/>
            </svg>
        </button>
    </div>

    <!-- Centered Minimalist Sign-In -->
    <main class="w-full max-w-[360px] mx-auto my-auto py-8 space-y-7">
        <div class="space-y-4">
            <img src="{{ route('admin.logo') }}" alt="VehiCare" class="h-9 w-9 object-contain" />
            <div>
                <p class="text-[26px] font-light tracking-tight leading-tight" style="color: var(--vc-ink-muted);">VehiCare</p>
                <h1 class="text-[28px] font-extrabold tracking-tight leading-none" style="color: var(--vc-ink);">Admin sign in</h1>
            </div>
        </div>

        @if($errors->any())
            <div class="rounded-xl border px-3.5 py-3 text-xs" style="background-color: var(--vc-danger-soft); border-color: rgba(220, 38, 38, 0.22); color: var(--vc-danger);">
                <ul class="space-y-1">
                    @foreach($errors->all() as $error)
                        <li>{{ $error }}</li>
                    @endforeach
                </ul>
            </div>
        @endif

        <form action="{{ route('admin.login.submit') }}" method="POST" class="space-y-4">
            @csrf

            <div class="space-y-1.5">
                <label for="email" class="block text-xs font-medium" style="color: var(--vc-ink-soft);">Email</label>
                <input
                    id="email"
                    type="email"
                    name="email"
                    value="{{ old('email') }}"
                    required
                    autofocus
                    autocomplete="email"
                    placeholder="admin@vehicare.com"
                    class="vc-input w-full px-3.5 py-2.5"
                />
            </div>

            <div class="space-y-1.5">
                <label for="password" class="block text-xs font-medium" style="color: var(--vc-ink-soft);">Password</label>
                <div class="relative">
                    <input
                        id="password"
                        type="password"
                        name="password"
                        required
                        autocomplete="current-password"
                        placeholder="Enter password"
                        class="vc-input w-full px-3.5 py-2.5 pr-10"
                    />
                    <button
                        type="button"
                        id="toggle-password-visibility"
                        class="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full cursor-pointer"
                        style="color: var(--vc-ink-muted);"
                        aria-label="Toggle password visibility"
                    >
                        <svg id="eye-open" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                            <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                        </svg>
                        <svg id="eye-closed" class="h-4 w-4 hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>
                        </svg>
                    </button>
                </div>
            </div>

            <label class="flex items-center gap-2 pt-0.5 text-xs cursor-pointer select-none" style="color: var(--vc-ink-soft);">
                <input type="checkbox" name="remember" class="h-3.5 w-3.5 rounded accent-[#FF5D2E]" />
                <span>Keep me signed in</span>
            </label>

            <button type="submit" class="vc-btn-primary w-full py-2.5 text-xs cursor-pointer mt-2">
                Sign in
            </button>
        </form>
    </main>

    <div class="text-center text-[11px]" style="color: var(--vc-ink-muted);">
        &copy; {{ date('Y') }} VehiCare
    </div>

    <script>
        (function () {
            const STORAGE_KEY = 'vehicare-admin-theme';
            const toggleBtn = document.getElementById('login-theme-toggle');
            const sun = document.getElementById('login-icon-sun');
            const moon = document.getElementById('login-icon-moon');

            function sync(theme) {
                const isDark = theme === 'dark';
                sun?.classList.toggle('hidden', !isDark);
                moon?.classList.toggle('hidden', isDark);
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
