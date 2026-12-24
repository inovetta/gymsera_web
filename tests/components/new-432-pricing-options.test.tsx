import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PlanCard } from '@/components/features/plan-card'
import { ProfileGenderNote } from '@/components/features/profile-gender-note'
import apiClient from '@/lib/api/client'
import { SubscribeFlowDialog } from '@/components/features/subscribe-flow-dialog'
import { SubscriptionCard } from '@/components/features/subscription-card'
import { subscriptionsApi } from '@/lib/api/subscriptions'
import { discoveryApi } from '@/lib/api/discovery'
import { ERROR_COPY_FALLBACK, resolveApiError } from '@/lib/api/error-copy'
import { readQuote, formatAmount, purchasableOptions, audienceLabel } from '@/lib/pricing'

/**
 * NEW-432 (website): one card per plan with the server's "from" price, duration chips and savings; a review step
 * that prints the server's quote and does no money arithmetic; stale quotes ask again; Buy Again keeps the option.
 * Contract: gymsera_be docs/changes/NEW-432.md.
 */
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
}))
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }))
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }))

const opt = (o: Record<string, unknown>) => ({ status: 'ACTIVE', membershipType: 'INDIVIDUAL', currency: 'PKR', ...o }) as any
const plan = {
  id: 'plan-1', businessId: 'gym-1', branchId: 'br-1', name: 'Premium', durationType: 'MONTHLY', durationValue: 1,
  price: 4000, currency: 'PKR', joiningFee: 0, securityFee: 0, freezeLimitDays: 0, isTrial: false, status: 'ACTIVE',
  startingPrice: '4000.00',
  savings: { amount: '600.00', percent: '5', comparisonLabel: 'against 3 monthly payments' },
  pricingOptions: [
    opt({ id: 'o-1', durationUnit: 'MONTH', durationValue: 1, durationLabel: '1 month', price: '4000.00', effectiveMonthly: '4000.00' }),
    opt({ id: 'o-3', durationUnit: 'MONTH', durationValue: 3, durationLabel: '3 months', price: '11400.00', effectiveMonthly: '3800.00', savings: { amount: '600.00', percent: '5', comparisonLabel: 'against 3 monthly payments' } }),
    opt({ id: 'o-d', durationUnit: 'DAY', durationValue: 1, durationLabel: '1 day', price: '300.00', effectiveMonthly: null }),
    opt({ id: 'o-f', durationLabel: '3 months', membershipType: 'FAMILY', price: '40800.00' }),
    opt({ id: 'o-x', durationLabel: '9 months', price: '1.00', status: 'INACTIVE' }),
  ],
} as any
const branch = { id: 'br-1', branchName: 'Main Branch', address: 'Street 1' }

const quote = (over: Record<string, unknown> = {}) => ({
  quoteId: 'q-1', expiresAt: '2099-01-01T00:00:00.000Z', currency: 'PKR', durationLabel: '3 months', effectiveMonthly: '3800.00',
  joiningFeeIncluded: true, subtotal: '13400.00', discountTotal: '-600.00', taxLine: null, total: '12901.00',
  lines: [
    { type: 'MEMBERSHIP', description: 'Premium, 3 months', quantity: 1, unitAmount: '12000.00', amount: '12000.00' },
    { type: 'DISCOUNT', description: 'Duration discount (5%)', quantity: 1, unitAmount: '-600.00', amount: '-600.00' },
    { type: 'JOINING_FEE', description: 'Joining fee', quantity: 1, unitAmount: '1500.00', amount: '1500.00' },
  ],
  period: { startDate: '2026-12-16', endDate: '2027-03-16' },
  ...over,
})

const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>{ui}</QueryClientProvider>)

const failure = (code: string, status = 409) => ({ response: { status, data: { success: false, error: { code, message: 'raw server text' } } } })

beforeEach(() => {
  vi.spyOn(discoveryApi, 'getPaymentDetails').mockResolvedValue({ bankName: 'Meezan', accountTitle: 'Iron Gym', accountNumber: '0123', iban: null, jazzCashNumber: null, easyPaisaNumber: null } as any)
})
afterEach(() => vi.restoreAllMocks())

describe('plan card: one card per plan', () => {
  it('starts on the shortest active monthly option, with its price at once and the server "from" price beside it', () => {
    const onSubscribe = vi.fn()
    wrap(<PlanCard plan={plan} onSubscribe={onSubscribe} />)
    expect(screen.getByTestId('plan-price')).toHaveTextContent('4,000')
    expect(screen.getByTestId('plan-from-price')).toHaveTextContent('From')
    expect(screen.getByTestId('plan-savings')).toHaveTextContent('Save 5% against 3 monthly payments')
    expect(screen.getAllByRole('radio').map((c) => (c.textContent ?? '').replace(/\s/g, ' '))).toEqual(['1 monthRs 4,000', '3 monthsRs 11,400Rs 3,800 per monthSave Rs 600 against 3 monthly payments', '1 dayRs 300'])
    expect(screen.getByRole('radio', { name: /^1 month/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByRole('button', { name: 'Choose a duration' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Subscribe Now' }))
    expect(onSubscribe).toHaveBeenCalledWith(plan, plan.pricingOptions[0])
  })

  it('with no monthly option it starts on the first active option; a longer monthly one is not preferred over a shorter', () => {
    const noMonthly = { ...plan, pricingOptions: [opt({ id: 'd', durationUnit: 'DAY', durationValue: 1, durationLabel: '1 day', price: '300.00' }), opt({ id: 'y', durationUnit: 'YEAR', durationValue: 1, durationLabel: '1 year', price: '40000.00' })] }
    const { unmount } = wrap(<PlanCard plan={noMonthly} onSubscribe={() => {}} />)
    expect(screen.getByTestId('plan-price')).toHaveTextContent('300')
    unmount()
    const months = { ...plan, pricingOptions: [
      opt({ id: 'm6', durationUnit: 'MONTH', durationValue: 6, durationLabel: '6 months', price: '21600.00' }),
      opt({ id: 'm3', durationUnit: 'MONTH', durationValue: 3, durationLabel: '3 months', price: '11400.00' }),
      opt({ id: 'd', durationUnit: 'DAY', durationValue: 1, durationLabel: '1 day', price: '300.00' }),
    ] }
    wrap(<PlanCard plan={months} onSubscribe={() => {}} />)
    expect(screen.getByTestId('plan-price')).toHaveTextContent('11,400')
  })

  it('picking another chip shows that option\'s own price and the server\'s monthly figure, and hands the option on', () => {
    const onSubscribe = vi.fn()
    wrap(<PlanCard plan={plan} onSubscribe={onSubscribe} />)
    fireEvent.click(screen.getByRole('radio', { name: /3 months/ }))
    expect(screen.getByTestId('plan-price')).toHaveTextContent('11,400')
    expect(screen.getByTestId('plan-effective-monthly')).toHaveTextContent('3,800')
    fireEvent.click(screen.getByRole('button', { name: 'Subscribe Now' }))
    expect(onSubscribe).toHaveBeenCalledWith(plan, plan.pricingOptions[1])
  })

  it('a day option has no monthly figure (the server sends null)', () => {
    wrap(<PlanCard plan={plan} onSubscribe={() => {}} />)
    fireEvent.click(screen.getByRole('radio', { name: /1 day/ }))
    expect(screen.queryByTestId('plan-effective-monthly')).toBeNull()
  })

  it('a plan with no options (older API) is shown and bought as before', () => {
    const onSubscribe = vi.fn()
    const legacy = { ...plan, pricingOptions: undefined, startingPrice: undefined, savings: undefined }
    wrap(<PlanCard plan={legacy} onSubscribe={onSubscribe} />)
    expect(screen.queryByRole('radio')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Subscribe Now' }))
    expect(onSubscribe).toHaveBeenCalledWith(legacy, undefined)
  })

  it('family options are not sold from the plan card', () => {
    expect(purchasableOptions(plan).map((o) => o.id)).toEqual(['o-1', 'o-3', 'o-d'])
  })
})

describe('review step: the server quote, printed', () => {
  const dialog = () =>
    wrap(<SubscribeFlowDialog open onOpenChange={() => {}} plan={plan} option={plan.pricingOptions[1]} branch={branch} businessId="gym-1" />)

  it('asks for the quote with the chosen option and prints lines, label, monthly figure, period and joining-fee note', async () => {
    const get = vi.spyOn(subscriptionsApi, 'getQuote').mockResolvedValue(readQuote(quote()))
    dialog()
    expect(await screen.findByTestId('quote-total')).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith({ planId: 'plan-1', businessId: 'gym-1', branchId: 'br-1', pricingOptionId: 'o-3', membershipType: 'INDIVIDUAL' })
    expect(screen.getByTestId('quote-duration')).toHaveTextContent('3 months')
    expect(screen.getByTestId('quote-line-DISCOUNT')).toHaveTextContent('-')
    expect(screen.getByTestId('quote-line-JOINING_FEE')).toHaveTextContent('1,500')
    expect(screen.getByTestId('quote-effective-monthly')).toHaveTextContent('3,800')
    expect(screen.getByTestId('quote-period')).toHaveTextContent('Dec 16, 2026')
    expect(screen.getByTestId('quote-joining-fee-note')).toBeInTheDocument()
  })

  it('does no arithmetic: a total that is not the sum of its lines is printed as the server sent it', async () => {
    vi.spyOn(subscriptionsApi, 'getQuote').mockResolvedValue(readQuote(quote()))
    dialog()
    // 12,000 - 600 + 1,500 = 12,900, but the server says 12,901: the browser must show 12,901.
    expect(await screen.findByTestId('quote-total')).toHaveTextContent('12,901')
  })

  it('taxLine null draws no tax row; a tax line from the server is shown', async () => {
    const get = vi.spyOn(subscriptionsApi, 'getQuote').mockResolvedValue(readQuote(quote({
      lines: [...quote().lines, { type: 'TAX', description: 'Tax 0', amount: '0.00' }],
    })))
    const { unmount } = dialog()
    await screen.findByTestId('quote-total')
    expect(screen.queryByTestId('quote-line-TAX')).toBeNull()
    unmount()
    get.mockResolvedValue(readQuote(quote({ taxLine: { type: 'TAX', description: 'Sales tax', amount: '1032.00' } })))
    dialog()
    expect(await screen.findByTestId('quote-line-TAX')).toHaveTextContent('1,032')
  })

  it('creates the subscription with the option, the type and the quote id, and no amount', async () => {
    vi.spyOn(subscriptionsApi, 'getQuote').mockResolvedValue(readQuote(quote()))
    const create = vi.spyOn(subscriptionsApi, 'createSubscription').mockResolvedValue({
      success: true, data: { subscription: { id: 'sub-1' }, payment: { id: 'p', amount: '12901.00', currency: 'PKR' }, invoice: {} },
    } as any)
    dialog()
    await screen.findByTestId('quote-total')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue to payment' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment' }))
    await screen.findByTestId('amount-due')
    expect(create).toHaveBeenCalledWith({ planId: 'plan-1', businessId: 'gym-1', branchId: 'br-1', pricingOptionId: 'o-3', membershipType: 'INDIVIDUAL', quoteId: 'q-1' })
    expect(screen.getByTestId('amount-due')).toHaveTextContent('12,901')
  })

  it.each(['stale_quote', 'quote_amount_mismatch', 'quote_already_used'])('%s: a fresh quote is shown and the member confirms it before anything is created', async (code) => {
    const get = vi.spyOn(subscriptionsApi, 'getQuote')
      .mockResolvedValueOnce(readQuote(quote()))
      .mockResolvedValueOnce(readQuote(quote({ quoteId: 'q-2', total: '13000.00' })))
    const create = vi.spyOn(subscriptionsApi, 'createSubscription')
      .mockRejectedValueOnce(failure(code))
      .mockResolvedValueOnce({ success: true, data: { subscription: { id: 'sub-1' }, payment: { id: 'p', amount: '13000.00', currency: 'PKR' }, invoice: {} } } as any)
    dialog()
    await screen.findByTestId('quote-total')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue to payment' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment' }))

    expect(await screen.findByTestId('price-changed-notice')).toHaveTextContent('no longer matches the current membership price')
    await waitFor(() => expect(screen.getByTestId('quote-total')).toHaveTextContent('13,000'))
    expect(get).toHaveBeenCalledTimes(2)
    expect(create).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('amount-due')).toBeNull()

    const confirm = await screen.findByRole('button', { name: 'Confirm new price' })
    await waitFor(() => expect(confirm).toBeEnabled())
    fireEvent.click(confirm)
    await screen.findByTestId('amount-due')
    expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ quoteId: 'q-2' }))
  })

  it('a plan without options still reviews through the quote (legacy fields, no arithmetic)', async () => {
    vi.spyOn(subscriptionsApi, 'getQuote').mockResolvedValue(readQuote({ price: '3000.00', joiningFee: '500.00', securityFee: '0', totalPrice: '3500.00', currency: 'PKR' }))
    wrap(<SubscribeFlowDialog open onOpenChange={() => {}} plan={{ ...plan, pricingOptions: undefined }} branch={branch} businessId="gym-1" />)
    expect(await screen.findByTestId('quote-total')).toHaveTextContent('3,500')
    expect(screen.getByTestId('quote-line-JOINING_FEE')).toHaveTextContent('500')
    expect(screen.queryByTestId('quote-line-SECURITY_DEPOSIT')).toBeNull()
  })

  it('a quote that cannot load shows an error with retry and keeps Continue off', async () => {
    vi.spyOn(subscriptionsApi, 'getQuote').mockRejectedValue({ request: {}, message: 'Network Error' })
    dialog()
    expect(await screen.findByRole('button', { name: /retry/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue to payment' })).toBeDisabled()
  })
})

describe('Buy Again keeps the option', () => {
  const sub = {
    id: 's1', userId: 'u', branchId: 'b', membershipPlanId: 'p', autoRenew: false, status: 'ACTIVE', startDate: '2026-12-01', endDate: '2026-12-31',
    membershipPlan: { name: 'Premium', durationType: 'MONTHLY', durationValue: 1, price: 4000, currency: 'PKR' }, branch: { branchName: 'Uptown' },
    totalDays: 30, usedDays: 10, remainingDays: 20, frozenDays: 0, canBuyAgain: true, pricingOptionId: 'o-3', membershipType: 'INDIVIDUAL',
  }

  it('a stale renewal quote is re-quoted and needs a second confirmation', async () => {
    const q = (id: string, total: string) => readQuote(quote({ quoteId: id, total, joiningFeeIncluded: false, lines: [{ type: 'MEMBERSHIP', description: 'Premium, 3 months', amount: total }] }))
    const get = vi.spyOn(subscriptionsApi, 'getRenewQuote').mockResolvedValueOnce(q('r-1', '11400.00')).mockResolvedValueOnce(q('r-2', '11900.00'))
    const renew = vi.spyOn(subscriptionsApi, 'renewSubscription')
      .mockRejectedValueOnce(failure('stale_quote'))
      .mockResolvedValueOnce({ success: true, message: 'ok', data: {} } as never)
    wrap(<SubscriptionCard subscription={sub as never} />)
    fireEvent.click(screen.getByRole('button', { name: /buy again/i }))
    const d = screen.getByRole('alertdialog')
    await waitFor(() => expect(within(d).getByTestId('quote-total')).toHaveTextContent('11,400'))
    expect(within(d).queryByTestId('quote-joining-fee-note')).toBeNull()
    fireEvent.click(within(d).getByRole('button', { name: 'Buy Again' }))
    await waitFor(() => expect(within(d).getByTestId('quote-total')).toHaveTextContent('11,900'))
    expect(get).toHaveBeenCalledTimes(2)
    expect(renew).toHaveBeenCalledTimes(1)
    const confirm = await within(d).findByRole('button', { name: 'Confirm new price' })
    await waitFor(() => expect(confirm).toBeEnabled())
    fireEvent.click(confirm)
    await waitFor(() => expect(renew).toHaveBeenLastCalledWith('s1', { pricingOptionId: 'o-3', membershipType: 'INDIVIDUAL', quoteId: 'r-2' }))
  })
})

describe('quote reading, amounts and error copy', () => {
  it('formatAmount keeps whole amounts plain and fractional ones at two decimals, and never adds', () => {
    expect(formatAmount('4000.00', 'PKR')).toMatch(/4,000$/)
    expect(formatAmount('3800.50', 'PKR')).toMatch(/3,800\.50$/)
    expect(formatAmount(null)).toBe('')
  })

  it('the new codes have en, ur and ar copy; the English is the contract\'s sentence', () => {
    const codes = {
      stale_quote: 'This quote expired or no longer matches the current membership price. Request a new quote.',
      quote_amount_mismatch: 'Payment amount does not match the quoted amount.',
      quote_already_used: 'This quote has already been used.',
      pricing_option_inactive: 'This pricing option is not available for purchase.',
      pricing_option_not_found: 'Pricing option not found.',
      discount_not_eligible: 'No submitted discount is eligible for this purchase.',
    }
    for (const [code, en] of Object.entries(codes)) {
      expect(resolveApiError(failure(code)).message).toBe(en)
      expect(ERROR_COPY_FALLBACK[code].ur.length).toBeGreaterThan(5)
      expect(ERROR_COPY_FALLBACK[code].ar.length).toBeGreaterThan(5)
      expect(resolveApiError(failure(code), 'ur').message).toBe(ERROR_COPY_FALLBACK[code].ur)
      expect(resolveApiError(failure(code), 'ar').message).toBe(ERROR_COPY_FALLBACK[code].ar)
    }
  })
})

describe('plan audience (NEW-432)', () => {
  it.each([['WOMEN', 'Women only'], ['MEN', 'Men only']])('a %s plan shows the "%s" badge, to every visitor', (audience, text) => {
    wrap(<PlanCard plan={{ ...plan, audience }} onSubscribe={vi.fn()} />)
    expect(screen.getByTestId('plan-audience')).toHaveTextContent(text)
  })

  it('an EVERYONE plan, or an older API without audience, shows no badge', () => {
    const { unmount } = wrap(<PlanCard plan={{ ...plan, audience: 'EVERYONE' }} onSubscribe={vi.fn()} />)
    expect(screen.queryByTestId('plan-audience')).toBeNull()
    unmount()
    wrap(<PlanCard plan={plan} onSubscribe={vi.fn()} />)
    expect(screen.queryByTestId('plan-audience')).toBeNull()
    expect(audienceLabel(undefined)).toBeNull()
  })

  it('discovery passes profileGenderMissing through only when the server sends true, and keeps each plan\'s audience', async () => {
    const answer = (extra: Record<string, unknown>) => ({
      data: { success: true, data: { business: { id: 'gym-1', name: 'Iron Gym', branches: [] }, membershipPlans: [{ ...plan, audience: 'EVERYONE' }], ...extra } },
    })
    const get = vi.spyOn(apiClient, 'get').mockResolvedValueOnce(answer({ profileGenderMissing: true }) as any)
    const missing = await discoveryApi.getBusiness('gym-1')
    expect(get).toHaveBeenCalledWith('/discovery/businesses/gym-1')
    expect((missing.data as any).profileGenderMissing).toBe(true)
    expect(missing.data!.membershipPlans[0].audience).toBe('EVERYONE')

    get.mockResolvedValueOnce(answer({}) as any)
    expect('profileGenderMissing' in ((await discoveryApi.getBusiness('gym-1')).data as any)).toBe(false)
  })

  it('the profile note says women and men plans are shown, asks to set the gender before buying, and links to the profile', () => {
    wrap(<ProfileGenderNote returnTo="/gyms/g1/branches/b1" />)
    expect(screen.getByTestId('profile-gender-note')).toHaveTextContent('Set your gender in your profile before you buy')
    expect(screen.getByTestId('profile-gender-note')).not.toHaveTextContent('everyone only')
    expect(screen.getByRole('link', { name: 'Set your gender' })).toHaveAttribute('href', '/profile?tab=fitness&returnTo=%2Fgyms%2Fg1%2Fbranches%2Fb1')
  })

  it('plan_audience_mismatch has the contract sentence in English and Urdu and Arabic copy (ur and ar need native review)', () => {
    expect(resolveApiError(failure('plan_audience_mismatch')).message).toBe('This member does not match the plan audience.')
    expect(resolveApiError(failure('profile_gender_required')).message).toBe('Complete the member profile gender before purchasing this plan.')
    for (const code of ['plan_audience_mismatch', 'profile_gender_required']) {
      expect(resolveApiError(failure(code), 'ur').message).toBe(ERROR_COPY_FALLBACK[code].ur)
      expect(resolveApiError(failure(code), 'ar').message).toBe(ERROR_COPY_FALLBACK[code].ar)
      expect(ERROR_COPY_FALLBACK[code].ur.length).toBeGreaterThan(5)
      expect(ERROR_COPY_FALLBACK[code].ar.length).toBeGreaterThan(5)
    }
  })

  it('a plan_audience_mismatch on purchase shows the audience message and creates nothing, with no re-quote loop', async () => {
    const get = vi.spyOn(subscriptionsApi, 'getQuote').mockResolvedValue(readQuote(quote()))
    const create = vi.spyOn(subscriptionsApi, 'createSubscription').mockRejectedValue(failure('plan_audience_mismatch'))
    wrap(<SubscribeFlowDialog open onOpenChange={() => {}} plan={{ ...plan, audience: 'WOMEN' }} option={plan.pricingOptions[1]} branch={branch} businessId="gym-1" />)
    await screen.findByTestId('quote-total')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue to payment' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment' }))
    // ACCOUNT-GENDER: a clear audience message (own panel), not the server's member-centred sentence.
    expect(await screen.findByTestId('plan-audience-mismatch')).toHaveTextContent('This plan is for a different audience than the gender saved on your account. Please choose another plan.')
    expect(screen.queryByTestId('price-changed-notice')).toBeNull()
    expect(create).toHaveBeenCalledTimes(1)
    expect(get).toHaveBeenCalledTimes(1)
  })
})
