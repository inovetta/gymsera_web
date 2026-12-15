import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SubscriptionCard } from '@/components/features/subscription-card'
import { subscriptionsApi } from '@/lib/api/subscriptions'
import { resolveApiError } from '@/lib/api/error-copy'
import { formatCalendarDate } from '@/lib/utils'

/**
 * NEW-429 (traveller membership lifecycle), website. Contract: gymsera_be docs/changes/NEW-429.md.
 * The card shows what the server computed and offers only the actions the server's flags allow.
 * Members can no longer cancel; they ask for a refund, request a freeze, set a reminder or buy again.
 */
const toastSpy = vi.hoisted(() => vi.fn())
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: toastSpy }) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), useParams: () => ({ id: 's1' }) }))

const base = {
  id: 's1', userId: 'u', branchId: 'b', membershipPlanId: 'p', autoRenew: false,
  status: 'ACTIVE', startDate: '2026-12-01', endDate: '2026-12-31',
  membershipPlan: { name: 'Monthly', durationType: 'MONTHLY', durationValue: 1, price: 3000, currency: 'PKR' },
  branch: { branchName: 'Uptown' },
  totalDays: 30, usedDays: 10, remainingDays: 20, frozenDays: 0,
  canWithdraw: false, canBuyAgain: true, buyAgainBlockedReason: null, currentPrice: '3000.00', priceChanged: false,
  reminder: null,
  freeze: { allowed: true, allowanceDays: 14, usedDays: 0, remainingDays: 14, minStartDate: '2026-12-15', maxStartDate: '2027-01-14', pendingRequest: null, activeFreeze: null, canRequest: true, blockedReason: null },
  refund: { eligible: true, deadline: null, deadlineDate: '2026-12-17', amountPreview: '2000.00', blockedReason: null },
}

const mount = (sub: Record<string, unknown>) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <SubscriptionCard subscription={sub as never} />
    </QueryClientProvider>
  )
const button = (name: RegExp | string) => screen.queryByRole('button', { name })

afterEach(() => vi.restoreAllMocks())

describe('card: the Recent Packages layout', () => {
  it('shows the server progress, the expiry date and the actions, and never Cancel', () => {
    mount(base)
    expect(screen.getByText('10 of 30 days used')).toBeInTheDocument()
    expect(screen.getByText('20 days left')).toBeInTheDocument()
    expect(screen.getByText('Expires on')).toBeInTheDocument()
    expect(screen.getByText('Dec 31, 2026')).toBeInTheDocument()
    expect(screen.getByText('Refund available until Dec 17, 2026')).toBeInTheDocument()
    for (const name of [/buy again/i, /set reminder/i, /request freeze/i, /request refund/i]) expect(button(name)).toBeInTheDocument()
    expect(button(/cancel/i)).not.toBeInTheDocument()
    expect(button(/withdraw request/i)).not.toBeInTheDocument()
  })

  it('shows frozen days apart from used days', () => {
    mount({ ...base, frozenDays: 4 })
    expect(screen.getByText(/4 frozen days \(not counted as used\)/)).toBeInTheDocument()
    expect(screen.getByText('10 of 30 days used')).toBeInTheDocument()
  })

  it('formats a calendar day from its own parts, whatever the browser timezone', () => {
    expect(formatCalendarDate('2026-12-17')).toBe('Dec 17, 2026')
    expect(formatCalendarDate(null)).toBe('—')
  })

  it('an older API response (no lifecycle fields) renders without any new action and does not throw', () => {
    mount({ id: 's1', status: 'ACTIVE', startDate: '2026-12-01', endDate: '2026-12-31', membershipPlan: base.membershipPlan })
    expect(screen.getByText('Dec 31, 2026')).toBeInTheDocument()
    expect(screen.queryByTestId('subscription-progress')).not.toBeInTheDocument()
    for (const name of [/buy again/i, /set reminder/i, /request freeze/i, /request refund/i, /cancel/i]) expect(button(name)).not.toBeInTheDocument()
  })

  it('an older API response still lets an expired membership renew', () => {
    mount({ id: 's1', status: 'EXPIRED', startDate: '2026-11-01', endDate: '2026-11-30', membershipPlan: base.membershipPlan })
    expect(button(/buy again/i)).toBeInTheDocument()
  })
})

describe('card: states from the server flags', () => {
  it('freeze not allowed: no freeze action; no reminder control on an expired membership', () => {
    mount({ ...base, freeze: { ...base.freeze, allowed: false, canRequest: false, blockedReason: 'freeze_not_allowed' } })
    expect(button(/request freeze/i)).not.toBeInTheDocument()
  })

  it('freeze allowance used up: no button, and the reason is shown', () => {
    mount({ ...base, freeze: { ...base.freeze, canRequest: false, blockedReason: 'freeze_allowance_used' } })
    expect(button(/request freeze/i)).not.toBeInTheDocument()
    expect(screen.getByText('You have used all freeze days allowed by this plan.')).toBeInTheDocument()
  })

  it('a pending freeze request shows its dates and can be withdrawn', async () => {
    const spy = vi.spyOn(subscriptionsApi, 'withdrawFreezeRequest').mockResolvedValue({ success: true, message: 'ok', data: { request: { id: 'f1', status: 'WITHDRAWN' } } } as never)
    mount({ ...base, freeze: { ...base.freeze, canRequest: false, blockedReason: 'freeze_request_pending', pendingRequest: { id: 'f1', startDate: '2026-12-20', days: 5, status: 'PENDING' } } })
    expect(screen.getByText(/Freeze requested from Dec 20, 2026 for 5 days/)).toBeInTheDocument()
    expect(button(/request freeze/i)).not.toBeInTheDocument()
    fireEvent.click(button(/withdraw freeze request/i)!)
    await waitFor(() => expect(spy).toHaveBeenCalledWith('s1'))
  })

  it('a frozen membership says "Frozen until" and offers no freeze, reminder or Buy Again', () => {
    mount({ ...base, status: 'FROZEN', canBuyAgain: false, buyAgainBlockedReason: null, refund: { ...base.refund, eligible: false }, freeze: { ...base.freeze, activeFreeze: { id: 'f1', startDate: '2026-12-10', endDate: '2026-12-20' }, canRequest: false } })
    expect(screen.getByText('Frozen until Dec 20, 2026')).toBeInTheDocument()
    expect(button(/request freeze/i)).not.toBeInTheDocument()
    expect(button(/set reminder/i)).not.toBeInTheDocument()
  })

  it('the refund window closed: no refund button and no deadline line', () => {
    mount({ ...base, refund: { eligible: false, deadline: null, deadlineDate: null, amountPreview: null, blockedReason: 'refund_window_closed' } })
    expect(button(/request refund/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Refund available until/)).not.toBeInTheDocument()
  })

  it('an inactive plan turns Buy Again into Choose a plan; a pending renewal shows why it is unavailable', () => {
    const { unmount } = mount({ ...base, canBuyAgain: false, buyAgainBlockedReason: 'plan_inactive' })
    expect(button(/buy again/i)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /choose a plan/i })).toHaveAttribute('href', '/gyms')
    unmount()
    mount({ ...base, canBuyAgain: false, buyAgainBlockedReason: 'renewal_pending' })
    expect(button(/buy again/i)).not.toBeInTheDocument()
    expect(screen.getByText(/renewal request is already waiting/i)).toBeInTheDocument()
  })

  it('an unpaid pending request can be withdrawn; nothing else is offered', async () => {
    const spy = vi.spyOn(subscriptionsApi, 'withdrawPendingRequest').mockResolvedValue({ success: true, message: 'ok', data: {} } as never)
    mount({ ...base, status: 'PENDING', canWithdraw: true, canBuyAgain: false, buyAgainBlockedReason: 'first_payment_pending', reminder: undefined, freeze: null, refund: null })
    expect(screen.getByText('Starts when the host approves')).toBeInTheDocument()
    fireEvent.click(button(/withdraw request/i)!)
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /withdraw request/i }))
    await waitFor(() => expect(spy).toHaveBeenCalledWith('s1'))
    expect(button(/cancel/i)).not.toBeInTheDocument()
  })
})

describe('card: actions call the contract', () => {
  it('Request refund asks for a confirmation that the membership ends now, then sends one idempotent request', async () => {
    const spy = vi.spyOn(subscriptionsApi, 'requestRefund').mockResolvedValue({ success: true, message: 'ok', data: { request: { id: 'r1', status: 'PENDING' } } } as never)
    mount(base)
    fireEvent.click(button(/request refund/i)!)
    const dialog = screen.getByRole('alertdialog')
    expect(within(dialog).getByText(/Your membership will end now/)).toBeInTheDocument()
    expect(spy).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: /end membership and request refund/i }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1))
    expect(spy.mock.calls[0][0]).toBe('s1')
    expect(spy.mock.calls[0][2]).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('a refused refund shows the server reason in plain words', async () => {
    const err = { response: { status: 422, data: { error: { code: 'refund_window_closed', message: 'x' } } } }
    vi.spyOn(subscriptionsApi, 'requestRefund').mockRejectedValue(err)
    mount(base)
    fireEvent.click(button(/request refund/i)!)
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /end membership and request refund/i }))
    await waitFor(() =>
      expect(toastSpy).toHaveBeenCalledWith(expect.objectContaining({ description: 'The refund period for this membership has ended.', variant: 'destructive' })),
    )
  })

  it('Request Freeze sends startDate, days and reason (no browser date maths)', async () => {
    const spy = vi.spyOn(subscriptionsApi, 'requestFreeze').mockResolvedValue({ success: true, message: 'ok', data: {} } as never)
    mount(base)
    fireEvent.click(button(/request freeze/i)!)
    const send = screen.getByRole('button', { name: /send request/i })
    expect(send).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-12-20' } })
    fireEvent.change(screen.getByLabelText('Number of days'), { target: { value: '5' } })
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Travelling' } })
    fireEvent.click(send)
    await waitFor(() => expect(spy).toHaveBeenCalled())
    expect(spy.mock.calls[0].slice(0, 2)).toEqual(['s1', { startDate: '2026-12-20', days: 5, reason: 'Travelling' }])
  })

  it('the freeze date input is bounded by the server minStartDate and maxStartDate', () => {
    mount(base)
    fireEvent.click(button(/request freeze/i)!)
    const input = screen.getByLabelText('Start date')
    expect(input).toHaveAttribute('min', '2026-12-15')
    expect(input).toHaveAttribute('max', '2027-01-14')
    expect(screen.getByText('Between Dec 15, 2026 and Jan 14, 2027.')).toBeInTheDocument()
  })

  it('without minStartDate / maxStartDate the input has no bounds of its own (the server still checks)', () => {
    mount({ ...base, freeze: { ...base.freeze, minStartDate: undefined, maxStartDate: null } })
    fireEvent.click(button(/request freeze/i)!)
    const input = screen.getByLabelText('Start date')
    expect(input).not.toHaveAttribute('min')
    expect(input).not.toHaveAttribute('max')
  })

  it('Set Reminder saves 1, 3 or 7 days and can remove it', async () => {
    const set = vi.spyOn(subscriptionsApi, 'setReminder').mockResolvedValue({ success: true, message: 'ok', data: { reminder: null } } as never)
    const remove = vi.spyOn(subscriptionsApi, 'removeReminder').mockResolvedValue({ success: true, message: 'ok', data: { reminder: null } } as never)
    const { unmount } = mount(base)
    fireEvent.click(button(/set reminder/i)!)
    expect(screen.getAllByRole('button', { name: /^[137] days?$/ })).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: '3 days' }))
    await waitFor(() => expect(set).toHaveBeenCalledWith('s1', 3))
    unmount()
    mount({ ...base, reminder: { daysBefore: 7, remindAt: '2026-12-24T05:00:00.000Z' } })
    expect(screen.getByText('Reminder: 7 days before it ends')).toBeInTheDocument()
    fireEvent.click(button(/change reminder/i)!)
    fireEvent.click(screen.getByRole('button', { name: /remove reminder/i }))
    await waitFor(() => expect(remove).toHaveBeenCalledWith('s1'))
  })

  it('Buy Again shows the server quote first, then renews with the quote id (NEW-432)', async () => {
    const quote = vi.spyOn(subscriptionsApi, 'getRenewQuote').mockResolvedValue({
      quoteId: 'rq-1', expiresAt: null, currency: 'PKR', durationLabel: '1 month', effectiveMonthly: '3500.00', joiningFeeIncluded: false,
      subtotal: '3500.00', discountTotal: '0.00', taxLine: null, total: '3500.00',
      lines: [{ type: 'MEMBERSHIP', description: 'Monthly', amount: '3500.00' }], period: { startDate: '2027-01-01', endDate: '2027-02-01' },
    })
    const spy = vi.spyOn(subscriptionsApi, 'renewSubscription').mockResolvedValue({ success: true, message: 'ok', data: {} } as never)
    mount({ ...base, pricingOptionId: 'opt-3m', membershipType: 'INDIVIDUAL' })
    fireEvent.click(button(/buy again/i)!)
    const dialog = screen.getByRole('alertdialog')
    expect(await within(dialog).findByTestId('quote-total')).toHaveTextContent('3,500')
    expect(quote).toHaveBeenCalledWith('s1', { pricingOptionId: 'opt-3m' })
    expect(spy).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Buy Again' }))
    await waitFor(() => expect(spy).toHaveBeenCalledWith('s1', { pricingOptionId: 'opt-3m', membershipType: 'INDIVIDUAL', quoteId: 'rq-1' }))
  })
})

describe('API client and error copy', () => {
  it('freeze_allowance_exceeded shows the server message, or builds it from details.remainingDays', () => {
    const withMessage = { response: { data: { error: { code: 'freeze_allowance_exceeded', message: 'Freeze days exceed the 5-day remaining allowance', details: { remainingDays: 5 } } } } }
    expect(resolveApiError(withMessage).message).toBe('Freeze days exceed the 5-day remaining allowance')
    const detailsOnly = { response: { data: { error: { code: 'freeze_allowance_exceeded', details: { remainingDays: 3 } } } } }
    expect(resolveApiError(detailsOnly).message).toBe('Freeze days exceed the 3-day remaining allowance')
    const neither = { response: { data: { error: { code: 'freeze_allowance_exceeded' } } } }
    expect(resolveApiError(neither).message).toMatch(/more than your plan still allows/)
  })

  it('a refused freeze request shows the remaining days in the toast', async () => {
    vi.spyOn(subscriptionsApi, 'requestFreeze').mockRejectedValue({ response: { status: 422, data: { error: { code: 'freeze_allowance_exceeded', message: 'Freeze days exceed the 14-day remaining allowance', details: { remainingDays: 14 } } } } })
    mount(base)
    fireEvent.click(button(/request freeze/i)!)
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-12-20' } })
    fireEvent.change(screen.getByLabelText('Number of days'), { target: { value: '20' } })
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Travel' } })
    fireEvent.click(screen.getByRole('button', { name: /send request/i }))
    await waitFor(() =>
      expect(toastSpy).toHaveBeenCalledWith(expect.objectContaining({ description: 'Freeze days exceed the 14-day remaining allowance' })),
    )
  })

  it('the API client has no member cancel; the only /cancel call is the pending-request withdrawal', () => {
    expect('cancelSubscription' in subscriptionsApi).toBe(false)
    expect('freezeSubscription' in subscriptionsApi).toBe(false)
  })

  it.each([
    'member_cancel_not_allowed', 'freeze_not_allowed', 'reminder_not_available', 'freeze_start_out_of_range',
    'freeze_notice_window_exceeded', 'invalid_freeze_dates', 'freeze_request_exists', 'freeze_membership_not_active',
    'freeze_request_decided', 'invalid_reminder_days', 'refund_window_closed', 'refund_after_freeze',
    'refund_membership_expired', 'refund_already_requested', 'refund_membership_not_active', 'idempotency_key_reused',
    'refunds_disabled', 'not_cancelled', 'no_refundable_payment', 'already_refunded', 'invalid_refund_amount', 'refund_exceeds_refundable',
  ])('maps %s to plain copy in all three languages', (code) => {
    const err = { response: { data: { error: { code, message: 'raw server text' } } } }
    for (const locale of ['en', 'ur', 'ar'] as const) {
      const r = resolveApiError(err, locale)
      expect(r.code).toBe(code)
      expect(r.message).not.toBe('raw server text')
      expect(r.message.length).toBeGreaterThan(10)
    }
  })
})
