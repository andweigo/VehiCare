@props(['paginator', 'insideCard' => false])

@if($paginator && method_exists($paginator, 'total') && $paginator->total() > 0)
    @php
        $current = $paginator->currentPage();
        $last = $paginator->lastPage();
        $start = max(1, $current - 2);
        $end = min($last, $current + 2);
    @endphp
    <div
        class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs {{ $insideCard ? 'px-5 py-3.5 border-t' : 'pt-2' }}"
        @if($insideCard) style="border-color: var(--vc-border);" @endif
    >
        <p class="tabular-nums" style="color: var(--vc-ink-muted);">
            Showing <span class="font-medium" style="color: var(--vc-ink);">{{ number_format($paginator->firstItem()) }}–{{ number_format($paginator->lastItem()) }}</span>
            of <span class="font-medium" style="color: var(--vc-ink);">{{ number_format($paginator->total()) }}</span>
        </p>

        <nav class="flex items-center gap-1" aria-label="Pagination">
            {{-- Previous --}}
            @if($paginator->onFirstPage())
                <span class="px-2.5 py-1.5 rounded-lg text-xs select-none opacity-40" style="color: var(--vc-ink-muted);">Prev</span>
            @else
                <a href="{{ $paginator->previousPageUrl() }}" rel="prev" class="px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors hover:bg-[var(--vc-hover)]" style="color: var(--vc-ink-soft);">Prev</a>
            @endif

            {{-- First page + leading ellipsis --}}
            @if($start > 1)
                <a href="{{ $paginator->url(1) }}" class="min-w-8 px-2 py-1.5 rounded-lg text-center text-xs font-medium tabular-nums transition-colors hover:bg-[var(--vc-hover)]" style="color: var(--vc-ink-soft);">1</a>
                @if($start > 2)
                    <span class="px-1 text-xs" style="color: var(--vc-ink-muted);">&hellip;</span>
                @endif
            @endif

            {{-- Page window --}}
            @for($page = $start; $page <= $end; $page++)
                @if($page === $current)
                    <span aria-current="page" class="min-w-8 px-2 py-1.5 rounded-lg text-center text-xs font-semibold tabular-nums vc-on-accent" style="background-color: var(--vc-accent);">{{ $page }}</span>
                @else
                    <a href="{{ $paginator->url($page) }}" class="min-w-8 px-2 py-1.5 rounded-lg text-center text-xs font-medium tabular-nums transition-colors hover:bg-[var(--vc-hover)]" style="color: var(--vc-ink-soft);">{{ $page }}</a>
                @endif
            @endfor

            {{-- Trailing ellipsis + last page --}}
            @if($end < $last)
                @if($end < $last - 1)
                    <span class="px-1 text-xs" style="color: var(--vc-ink-muted);">&hellip;</span>
                @endif
                <a href="{{ $paginator->url($last) }}" class="min-w-8 px-2 py-1.5 rounded-lg text-center text-xs font-medium tabular-nums transition-colors hover:bg-[var(--vc-hover)]" style="color: var(--vc-ink-soft);">{{ $last }}</a>
            @endif

            {{-- Next --}}
            @if($paginator->hasMorePages())
                <a href="{{ $paginator->nextPageUrl() }}" rel="next" class="px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors hover:bg-[var(--vc-hover)]" style="color: var(--vc-ink-soft);">Next</a>
            @else
                <span class="px-2.5 py-1.5 rounded-lg text-xs select-none opacity-40" style="color: var(--vc-ink-muted);">Next</span>
            @endif
        </nav>
    </div>
@endif
