<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>VehiCare Admin</title>
    <script>
        (function () {
            try {
                var saved = localStorage.getItem('vehicare-admin-theme');
                document.documentElement.setAttribute('data-theme', saved === 'dark' ? 'dark' : 'light');
            } catch (e) {}
        })();
    </script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Syne:wght@700;800&display=swap" rel="stylesheet">
    @if (file_exists(public_path('build/manifest.json')) || file_exists(public_path('hot')))
        @vite(['resources/css/app.css'])
    @else
        <script src="https://cdn.tailwindcss.com"></script>
    @endif
</head>
<body class="vc-admin-shell min-h-screen antialiased">
    <div class="max-w-6xl mx-auto py-8 px-4 sm:px-6">
        <header class="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b" style="border-color: var(--vc-border);">
            <div class="flex items-center gap-3">
                <img src="{{ route('admin.logo') }}" alt="VehiCare logo" class="h-10 w-10 rounded-xl object-contain" />
                <div>
                    <p class="vc-eyebrow">VehiCare Studio</p>
                    <h1 class="font-display text-2xl font-extrabold tracking-tight" style="color: var(--vc-ink);">Admin Console</h1>
                </div>
            </div>
            <div class="flex items-center gap-2.5">
                <a href="{{ route('admin.dashboard') }}" class="vc-btn-primary px-4 py-2 text-xs">Dashboard</a>
                <form action="{{ route('admin.logout') }}" method="POST" class="inline">
                    @csrf
                    <button type="submit" class="vc-btn-secondary px-4 py-2 text-xs">Logout</button>
                </form>
            </div>
        </header>

        @if(session('status'))
            <div class="mb-5 rounded-2xl border px-4 py-3 text-xs font-semibold" style="background-color: var(--vc-success-soft); border-color: rgba(22, 163, 74, 0.28); color: var(--vc-success);">
                {{ session('status') }}
            </div>
        @endif

        @if($errors->any())
            <div class="mb-5 rounded-2xl border px-4 py-3 text-xs" style="background-color: var(--vc-danger-soft); border-color: rgba(220, 38, 38, 0.28); color: var(--vc-danger);">
                <ul class="list-disc list-inside space-y-1">
                    @foreach($errors->all() as $error)
                        <li>{{ $error }}</li>
                    @endforeach
                </ul>
            </div>
        @endif

        <main>
            {{ $slot }}
        </main>
    </div>
</body>
</html>
