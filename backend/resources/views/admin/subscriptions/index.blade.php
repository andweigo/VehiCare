<x-admin-layout>
    <x-slot name="header">Subscriptions</x-slot>

    <div class="space-y-7">

        <!-- Open Hairline Metric Strip -->
        <section class="vc-surface grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x overflow-hidden" style="border-color: var(--vc-border);">
            <div class="p-5" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Pending</p>
                <p id="statPendingCount" class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-warning);">{{ $stats['pending_count'] }}</p>
            </div>
            <div class="p-5 border-l lg:border-l-0" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Refund processing</p>
                <p id="statRefundProcessingCount" class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-danger);">{{ $stats['refund_processing_count'] }}</p>
            </div>
            <div class="p-5" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Premium users</p>
                <p id="statPremiumUsersCount" class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-accent-ink);">{{ $stats['premium_users'] }}</p>
            </div>
            <div class="p-5 border-l lg:border-l-0" style="border-color: var(--vc-border);">
                <p class="text-xs font-medium" style="color: var(--vc-ink-muted);">Total attempts</p>
                <p id="statTotalPaymentsCount" class="mt-1.5 text-2xl font-bold tabular-nums" style="color: var(--vc-ink);">{{ $stats['total_payments'] }}</p>
            </div>
        </section>

        <!-- Minimal Underline Filter Tabs -->
        <div class="flex flex-wrap items-center gap-6 border-b text-xs" style="border-color: var(--vc-border);">
            <a href="{{ route('admin.subscriptions.index', ['tab' => 'all']) }}"
               class="pb-2.5 -mb-px border-b-2 font-medium transition-colors"
               style="border-color: {{ $tab === 'all' ? 'var(--vc-accent)' : 'transparent' }}; color: {{ $tab === 'all' ? 'var(--vc-ink)' : 'var(--vc-ink-muted)' }};">
                All (<span id="tabAllCount">{{ $stats['total_payments'] }}</span>)
            </a>
            <a href="{{ route('admin.subscriptions.index', ['tab' => 'pending']) }}"
               class="pb-2.5 -mb-px border-b-2 font-medium transition-colors"
               style="border-color: {{ $tab === 'pending' ? 'var(--vc-accent)' : 'transparent' }}; color: {{ $tab === 'pending' ? 'var(--vc-ink)' : 'var(--vc-ink-muted)' }};">
                Pending (<span id="tabPendingCount">{{ $stats['pending_count'] }}</span>)
            </a>
            <a href="{{ route('admin.subscriptions.index', ['tab' => 'cancellations']) }}"
               class="pb-2.5 -mb-px border-b-2 font-medium transition-colors"
               style="border-color: {{ $tab === 'cancellations' ? 'var(--vc-accent)' : 'transparent' }}; color: {{ $tab === 'cancellations' ? 'var(--vc-ink)' : 'var(--vc-ink-muted)' }};">
                Cancellations (<span id="tabCancellationsCount">{{ $stats['cancellations_count'] ?? 0 }}</span>)
            </a>
            <a href="{{ route('admin.subscriptions.index', ['tab' => 'refund_processing']) }}"
               class="pb-2.5 -mb-px border-b-2 font-medium transition-colors"
               style="border-color: {{ $tab === 'refund_processing' ? 'var(--vc-accent)' : 'transparent' }}; color: {{ $tab === 'refund_processing' ? 'var(--vc-ink)' : 'var(--vc-ink-muted)' }};">
                Refunds (<span id="tabRefundProcessingCount">{{ $stats['refund_processing_count'] }}</span>)
            </a>
            <a href="{{ route('admin.subscriptions.index', ['tab' => 'approved']) }}"
               class="pb-2.5 -mb-px border-b-2 font-medium transition-colors"
               style="border-color: {{ $tab === 'approved' ? 'var(--vc-accent)' : 'transparent' }}; color: {{ $tab === 'approved' ? 'var(--vc-ink)' : 'var(--vc-ink-muted)' }};">
                Approved (<span id="tabApprovedCount">{{ $stats['approved_count'] }}</span>)
            </a>
        </div>

        <!-- Payments Table -->
        <div class="vc-surface overflow-hidden">
            <div class="overflow-x-auto">
                <table class="vc-table">
                    <thead>
                        <tr>
                            <th>User</th>
                            <th>Plan</th>
                            <th>Amount</th>
                            <th>Reference</th>
                            <th>Status</th>
                            <th>Refund</th>
                            <th>Date</th>
                            <th class="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody id="paymentsTableBody">
                        @forelse($payments as $payment)
                            <tr data-id="{{ $payment->id }}">
                                <td>
                                    <p class="font-semibold" style="color: var(--vc-ink);">{{ $payment->user?->name ?? 'User #' . $payment->user_id }}</p>
                                    <p class="text-[11px]" style="color: var(--vc-ink-muted);">{{ $payment->user?->email }}</p>
                                </td>
                                <td class="whitespace-nowrap">
                                    <span style="color: var(--vc-ink);">Premium</span>
                                    <span class="text-[11px]" style="color: var(--vc-ink-muted);">&middot; {{ ucfirst($payment->billing_cycle) }}</span>
                                </td>
                                <td class="font-semibold tabular-nums whitespace-nowrap" style="color: var(--vc-ink);">
                                    ₱{{ number_format((float) $payment->amount, 2) }}
                                </td>
                                <td class="whitespace-nowrap">
                                    <p class="font-mono text-xs" style="color: var(--vc-ink);">{{ $payment->reference_number }}</p>
                                    <p class="text-[11px] uppercase" style="color: var(--vc-ink-muted);">{{ $payment->payment_method }}</p>
                                </td>
                                <td class="whitespace-nowrap">
                                    @if($payment->cancellation_status === 'requested')
                                        <span class="vc-dot" style="color: var(--vc-warning);">Cancel requested</span>
                                        <p class="mt-0.5 max-w-xs text-[10.5px] whitespace-normal" style="color: var(--vc-ink-muted);">
                                            Reason: {{ $payment->cancellation_reason }}
                                        </p>
                                    @elseif($payment->cancellation_status === 'approved')
                                        <span class="vc-dot" style="color: var(--vc-danger);">Cancelled by user</span>
                                        <p class="mt-0.5 max-w-xs text-[10.5px] whitespace-normal" style="color: var(--vc-ink-muted);">
                                            Reason: {{ $payment->cancellation_reason }}
                                        </p>
                                    @elseif($payment->subscription_revoked_at)
                                        <span class="vc-dot" style="color: var(--vc-danger);">Revoked</span>
                                        <p class="mt-0.5 max-w-xs text-[10.5px] whitespace-normal" style="color: var(--vc-ink-muted);">
                                            {{ $payment->subscriptionRevokedBy?->name ?? 'Admin' }}: {{ $payment->subscription_revocation_reason }}
                                        </p>
                                    @elseif($payment->status === 'approved')
                                        <span class="vc-dot" style="color: var(--vc-success);">Approved</span>
                                    @elseif($payment->status === 'rejected')
                                        <span class="vc-dot" style="color: var(--vc-danger);">Rejected</span>
                                    @else
                                        <span class="vc-dot" style="color: var(--vc-warning);">Pending</span>
                                    @endif
                                    @if($payment->cancellation_status === 'declined')
                                        <p class="mt-0.5 max-w-xs text-[10.5px] whitespace-normal" style="color: var(--vc-ink-muted);">
                                            Cancel declined: {{ $payment->cancellation_admin_note }}
                                        </p>
                                    @endif
                                </td>
                                <td class="whitespace-nowrap">
                                    @if($payment->refund_status === 'refunded')
                                        <span class="vc-dot" style="color: var(--vc-info);">Refunded</span>
                                    @elseif($payment->refund_status === 'processing')
                                        <span class="vc-dot" style="color: var(--vc-danger);">Processing</span>
                                    @else
                                        <span style="color: var(--vc-ink-muted);">—</span>
                                    @endif
                                </td>
                                <td class="text-xs whitespace-nowrap" style="color: var(--vc-ink-muted);">
                                    {{ $payment->submitted_at ? $payment->submitted_at->timezone(config('app.admin_timezone'))->format('M d, Y h:i A') : $payment->created_at->timezone(config('app.admin_timezone'))->format('M d, Y h:i A') }}
                                </td>
                                <td class="text-right whitespace-nowrap">
                                    <div class="inline-flex items-center justify-end gap-3">
                                        @if($payment->cancellation_status === 'requested')
                                            <form action="{{ route('admin.payments.cancellation.approve', $payment->id) }}" method="POST"
                                                  data-confirm="Approve cancellation of {{ $payment->reference_number }}? Premium access ends and a refund of ₱{{ number_format((float) $payment->amount, 2) }} starts processing."
                                                  data-confirm-title="Approve cancellation & refund"
                                                  data-confirm-label="Approve refund"
                                                  data-confirm-tone="success">
                                                @csrf
                                                <button type="submit" class="text-xs font-semibold hover:underline cursor-pointer" style="color: var(--vc-success);">
                                                    Approve refund
                                                </button>
                                            </form>
                                            <form action="{{ route('admin.payments.cancellation.decline', $payment->id) }}" method="POST"
                                                  class="inline-flex items-center gap-1.5">
                                                @csrf
                                                <input type="text" name="admin_note" required minlength="3" maxlength="500"
                                                       placeholder="Reason for declining" class="vc-input px-2 py-1 text-xs w-40">
                                                <button type="submit" class="text-xs font-medium hover:underline cursor-pointer" style="color: var(--vc-danger);">
                                                    Decline
                                                </button>
                                            </form>
                                        @elseif($payment->status === 'pending')
                                            <form action="{{ route('admin.payments.approve', $payment->id) }}" method="POST"
                                                  data-confirm="Approve payment {{ $payment->reference_number }} and activate Premium for {{ $payment->user?->name ?? 'this user' }}?"
                                                  data-confirm-title="Approve payment"
                                                  data-confirm-label="Approve"
                                                  data-confirm-tone="success">
                                                @csrf
                                                <button type="submit" class="text-xs font-semibold hover:underline cursor-pointer" style="color: var(--vc-success);">
                                                    Approve
                                                </button>
                                            </form>
                                            <button type="button"
                                                    data-payment-id="{{ $payment->id }}"
                                                    data-ref="{{ $payment->reference_number }}"
                                                    data-user="{{ $payment->user?->name ?? 'User' }}"
                                                    data-amount="₱{{ number_format((float) $payment->amount, 2) }}"
                                                    onclick="openRejectModal(this.dataset.paymentId, this.dataset.ref, this.dataset.user, this.dataset.amount)"
                                                    class="text-xs font-medium hover:underline cursor-pointer" style="color: var(--vc-danger);">
                                                Reject
                                            </button>
                                        @elseif($payment->status === 'rejected' && $payment->refund_status === 'processing')
                                            <form action="{{ route('admin.payments.complete-refund', $payment->id) }}" method="POST"
                                                  data-confirm="Complete simulated refund of ₱{{ number_format((float) $payment->amount, 2) }} for {{ $payment->reference_number }}?"
                                                  data-confirm-title="Complete refund"
                                                  data-confirm-label="Complete refund"
                                                  data-confirm-tone="primary">
                                                @csrf
                                                <button type="submit" class="text-xs font-semibold hover:underline cursor-pointer" style="color: var(--vc-accent-ink);">
                                                    Complete refund
                                                </button>
                                            </form>
                                        @else
                                            <span class="text-xs" style="color: var(--vc-ink-muted);">—</span>
                                        @endif
                                    </div>
                                </td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="8" class="py-12 text-center text-xs" style="color: var(--vc-ink-muted);">
                                    No payment records found.
                                </td>
                            </tr>
                        @endforelse
                    </tbody>
                </table>
            </div>

            <x-admin-pagination :paginator="$payments" :insideCard="true" />
        </div>

    </div>

    <!-- Rejection Modal -->
    <div id="rejectModal" class="fixed inset-0 z-50 hidden bg-black/55 backdrop-blur-xs items-center justify-center p-4">
        <div class="vc-surface w-full max-w-md p-6 space-y-4">
            <div class="flex justify-between items-center pb-3 border-b" style="border-color: var(--vc-border);">
                <h3 class="text-sm font-semibold" style="color: var(--vc-ink);">Reject payment</h3>
                <button type="button" onclick="closeRejectModal()" class="text-lg leading-none cursor-pointer" style="color: var(--vc-ink-muted);">&times;</button>
            </div>

            <form id="rejectForm" method="POST" class="space-y-4">
                @csrf
                <div class="space-y-1 text-xs" style="color: var(--vc-ink-soft);">
                    <p>Reference: <span id="modalRef" class="font-mono font-medium" style="color: var(--vc-ink);"></span></p>
                    <p>Subscriber: <span id="modalUser" class="font-medium" style="color: var(--vc-ink);"></span></p>
                    <p>Amount: <span id="modalAmount" class="font-semibold" style="color: var(--vc-accent-ink);"></span></p>
                </div>

                <div class="space-y-1.5">
                    <label class="block text-xs font-medium" style="color: var(--vc-ink-soft);">Reason</label>
                    <select name="rejection_reason_preset" id="reasonSelect" onchange="toggleCustomReason()" class="vc-input w-full px-3 py-2">
                        <option value="Payment could not be verified">Payment could not be verified</option>
                        <option value="Incorrect reference number">Incorrect reference number</option>
                        <option value="Incorrect amount">Incorrect amount</option>
                        <option value="Duplicate transaction">Duplicate transaction</option>
                        <option value="Invalid payment details">Invalid payment details</option>
                        <option value="Other">Other (Custom reason)</option>
                    </select>
                </div>

                <div id="customReasonWrap" class="space-y-1.5 hidden">
                    <label class="block text-xs font-medium" style="color: var(--vc-ink-soft);">Details</label>
                    <textarea name="custom_rejection_reason" rows="3" placeholder="Enter reason details..." class="vc-input w-full p-3"></textarea>
                </div>

                <p class="text-[11px] leading-relaxed" style="color: var(--vc-ink-muted);">
                    Rejecting sets refund status to Processing (1–3 business days) until completed.
                </p>

                <div class="flex justify-end gap-2.5 pt-2">
                    <button type="button" onclick="closeRejectModal()" class="vc-btn-ghost px-4 py-2 text-xs cursor-pointer">
                        Cancel
                    </button>
                    <button type="submit" class="vc-btn-primary px-4 py-2 text-xs cursor-pointer" style="background-color: var(--vc-danger);">
                        Confirm rejection
                    </button>
                </div>
            </form>
        </div>
    </div>

    <script>
        const currentTab = @json($tab);
        let isModalOpen = false;

        function openRejectModal(id, ref, user, amount) {
            isModalOpen = true;
            document.getElementById('modalRef').innerText = ref;
            document.getElementById('modalUser').innerText = user;
            document.getElementById('modalAmount').innerText = amount;
            document.getElementById('rejectForm').action = '/admin/payments/' + id + '/reject';
            document.getElementById('rejectModal').classList.remove('hidden');
            document.getElementById('rejectModal').classList.add('flex');
        }

        function closeRejectModal() {
            isModalOpen = false;
            document.getElementById('rejectModal').classList.remove('flex');
            document.getElementById('rejectModal').classList.add('hidden');
        }

        function toggleCustomReason() {
            const select = document.getElementById('reasonSelect');
            const wrap = document.getElementById('customReasonWrap');
            wrap.classList.toggle('hidden', select.value !== 'Other');
        }

        async function fetchLiveAdminData() {
            if (isModalOpen || window.vcConfirmOpen) return;

            try {
                const params = new URLSearchParams(window.location.search);
                params.set('tab', currentTab);
                const response = await fetch('/admin/subscriptions?' + params.toString(), {
                    headers: { 'Accept': 'application/json', 'X-Live-Poll': 'true' }
                });
                if (!response.ok) return;

                const data = await response.json();
                if (data.status === 'success' && data.stats) {
                    document.getElementById('statPendingCount').innerText = data.stats.pending_count;
                    document.getElementById('statRefundProcessingCount').innerText = data.stats.refund_processing_count;
                    document.getElementById('statPremiumUsersCount').innerText = data.stats.premium_users;
                    document.getElementById('statTotalPaymentsCount').innerText = data.stats.total_payments;

                    if (document.getElementById('tabAllCount')) document.getElementById('tabAllCount').innerText = data.stats.total_payments;
                    if (document.getElementById('tabPendingCount')) document.getElementById('tabPendingCount').innerText = data.stats.pending_count;
                    if (document.getElementById('tabCancellationsCount') && data.stats.cancellations_count !== undefined) document.getElementById('tabCancellationsCount').innerText = data.stats.cancellations_count;
                    if (document.getElementById('tabRefundProcessingCount')) document.getElementById('tabRefundProcessingCount').innerText = data.stats.refund_processing_count;
                    if (document.getElementById('tabApprovedCount')) document.getElementById('tabApprovedCount').innerText = data.stats.approved_count;

                    if (Array.isArray(data.payments)) {
                        renderAdminTableRows(data.payments);
                    }
                }
            } catch (err) {
                console.warn('Live admin data poll error:', err);
            }
        }

        function renderAdminTableRows(payments) {
            const tbody = document.getElementById('paymentsTableBody');
            if (!tbody) return;

            // Never wipe a note the admin is typing.
            const active = document.activeElement;
            if (active && tbody.contains(active) && active.tagName === 'INPUT') return;

            if (payments.length === 0) {
                tbody.innerHTML = `<tr><td colspan="8" class="py-12 text-center text-xs" style="color: var(--vc-ink-muted);">No payment records found.</td></tr>`;
                return;
            }

            tbody.innerHTML = payments.map(p => {
                const userName = escapeHtml(p.user ? p.user.name : ('User #' + p.user_id));
                const userEmail = escapeHtml(p.user ? p.user.email : '');
                const amount = Number(p.amount).toFixed(2);
                const cycle = p.billing_cycle ? (p.billing_cycle.charAt(0).toUpperCase() + p.billing_cycle.slice(1)) : 'Monthly';
                const method = escapeHtml((p.payment_method || 'CARD').toUpperCase());
                const ref = escapeHtml(p.reference_number || '');
                const timestampSource = p.submitted_at || p.created_at;
                const submittedDate = timestampSource ? new Date(timestampSource).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

                let statusHtml = `<span class="vc-dot" style="color: var(--vc-warning);">Pending</span>`;
                if (p.cancellation_status === 'requested') {
                    statusHtml = `<span class="vc-dot" style="color: var(--vc-warning);">Cancel requested</span><p class="mt-0.5 max-w-xs text-[10.5px] whitespace-normal" style="color: var(--vc-ink-muted);">Reason: ${escapeHtml(p.cancellation_reason || '')}</p>`;
                } else if (p.cancellation_status === 'approved') {
                    statusHtml = `<span class="vc-dot" style="color: var(--vc-danger);">Cancelled by user</span><p class="mt-0.5 max-w-xs text-[10.5px] whitespace-normal" style="color: var(--vc-ink-muted);">Reason: ${escapeHtml(p.cancellation_reason || '')}</p>`;
                } else if (p.subscription_revoked_at) {
                    statusHtml = `<span class="vc-dot" style="color: var(--vc-danger);">Revoked</span><p class="mt-0.5 max-w-xs text-[10.5px] whitespace-normal" style="color: var(--vc-ink-muted);">${escapeHtml(p.subscription_revoked_by?.name || 'Admin')}: ${escapeHtml(p.subscription_revocation_reason || '')}</p>`;
                } else if (p.status === 'approved') {
                    statusHtml = `<span class="vc-dot" style="color: var(--vc-success);">Approved</span>`;
                } else if (p.status === 'rejected') {
                    statusHtml = `<span class="vc-dot" style="color: var(--vc-danger);">Rejected</span>`;
                }
                if (p.cancellation_status === 'declined') {
                    statusHtml += `<p class="mt-0.5 max-w-xs text-[10.5px] whitespace-normal" style="color: var(--vc-ink-muted);">Cancel declined: ${escapeHtml(p.cancellation_admin_note || '')}</p>`;
                }

                let refundHtml = `<span style="color: var(--vc-ink-muted);">—</span>`;
                if (p.refund_status === 'refunded') {
                    refundHtml = `<span class="vc-dot" style="color: var(--vc-info);">Refunded</span>`;
                } else if (p.refund_status === 'processing') {
                    refundHtml = `<span class="vc-dot" style="color: var(--vc-danger);">Processing</span>`;
                }

                let actionsHtml = `<span class="text-xs" style="color: var(--vc-ink-muted);">—</span>`;
                const safeId = Number(p.id) || 0;
                if (p.cancellation_status === 'requested') {
                    actionsHtml = `
                        <form action="/admin/payments/${safeId}/cancellation/approve" method="POST" data-confirm="Approve cancellation of ${ref}? Premium access ends and a refund of ₱${amount} starts processing." data-confirm-title="Approve cancellation & refund" data-confirm-label="Approve refund" data-confirm-tone="success">
                            <input type="hidden" name="_token" value="${csrfToken}">
                            <button type="submit" class="text-xs font-semibold hover:underline cursor-pointer" style="color: var(--vc-success);">Approve refund</button>
                        </form>
                        <form action="/admin/payments/${safeId}/cancellation/decline" method="POST" class="inline-flex items-center gap-1.5">
                            <input type="hidden" name="_token" value="${csrfToken}">
                            <input type="text" name="admin_note" required minlength="3" maxlength="500" placeholder="Reason for declining" class="vc-input px-2 py-1 text-xs w-40">
                            <button type="submit" class="text-xs font-medium hover:underline cursor-pointer" style="color: var(--vc-danger);">Decline</button>
                        </form>
                    `;
                } else if (p.status === 'pending') {
                    actionsHtml = `
                        <form action="/admin/payments/${safeId}/approve" method="POST" data-confirm="Approve payment ${ref} and activate Premium for ${userName}?" data-confirm-title="Approve payment" data-confirm-label="Approve" data-confirm-tone="success">
                            <input type="hidden" name="_token" value="${csrfToken}">
                            <button type="submit" class="text-xs font-semibold hover:underline cursor-pointer" style="color: var(--vc-success);">Approve</button>
                        </form>
                        <button type="button" data-payment-id="${safeId}" data-ref="${ref}" data-user="${userName}" data-amount="₱${amount}" onclick="openRejectModal(this.dataset.paymentId, this.dataset.ref, this.dataset.user, this.dataset.amount)" class="text-xs font-medium hover:underline cursor-pointer" style="color: var(--vc-danger);">Reject</button>
                    `;
                } else if (p.status === 'rejected' && p.refund_status === 'processing') {
                    actionsHtml = `
                        <form action="/admin/payments/${safeId}/complete-refund" method="POST" data-confirm="Complete simulated refund of ₱${amount} for ${ref}?" data-confirm-title="Complete refund" data-confirm-label="Complete refund" data-confirm-tone="primary">
                            <input type="hidden" name="_token" value="${csrfToken}">
                            <button type="submit" class="text-xs font-semibold hover:underline cursor-pointer" style="color: var(--vc-accent-ink);">Complete refund</button>
                        </form>
                    `;
                }

                return `
                    <tr data-id="${p.id}">
                        <td>
                            <p class="font-semibold" style="color: var(--vc-ink);">${userName}</p>
                            <p class="text-[11px]" style="color: var(--vc-ink-muted);">${userEmail}</p>
                        </td>
                        <td class="whitespace-nowrap">
                            <span style="color: var(--vc-ink);">Premium</span>
                            <span class="text-[11px]" style="color: var(--vc-ink-muted);">&middot; ${cycle}</span>
                        </td>
                        <td class="font-semibold tabular-nums whitespace-nowrap" style="color: var(--vc-ink);">₱${amount}</td>
                        <td class="whitespace-nowrap">
                            <p class="font-mono text-xs" style="color: var(--vc-ink);">${ref}</p>
                            <p class="text-[11px] uppercase" style="color: var(--vc-ink-muted);">${method}</p>
                        </td>
                        <td class="whitespace-nowrap">${statusHtml}</td>
                        <td class="whitespace-nowrap">${refundHtml}</td>
                        <td class="text-xs whitespace-nowrap" style="color: var(--vc-ink-muted);">${submittedDate}</td>
                        <td class="text-right whitespace-nowrap"><div class="inline-flex items-center justify-end gap-3">${actionsHtml}</div></td>
                    </tr>
                `;
            }).join('');
        }

        function escapeHtml(value) {
            return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[ch]);
        }

        const csrfToken = '{{ csrf_token() }}';
        setInterval(fetchLiveAdminData, 3000);
    </script>
</x-admin-layout>
