import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PlanCard } from '@/components/features/plan-card'
import { SubscribeFlowDialog } from '@/components/features/subscribe-flow-dialog'
import { subscriptionsApi } from '@/lib/api/subscriptions'
import { discoveryApi } from '@/lib/api/discovery'
import { readQuote } from '@/lib/pricing'

/**
 * The plan "Essential" as GET /discovery/businesses/:id sends it (production, 2026-12-24): a Default 1 month option,
 * a family option, Quarterly (3 months) and Annual (12 months). The website must offer all three individual durations.
 */
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
}))
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }))
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }))

const o = (x: Record<string, unknown>) => ({ status: 'ACTIVE', membershipType: 'INDIVIDUAL', currency: 'PKR', durationUnit: 'MONTH', ...x }) as any
const essential = {
  id: 'plan-e', businessId: 'gym-1', branchId: 'br-1', name: 'Essential', durationType: 'MONTHLY', durationValue: 1,
  price: '2500.00', joiningFee: '1500.00', securityFee: '0.00', currency: 'PKR', freezeLimitDays: 0, isTrial: false, startingPrice: '2500.00',
  pricingOptions: [
    o({ id: 'o-default', label: 'Default', durationValue: 1, durationLabel: '1 month', price: '2500.00', effectiveMonthly: 2500, savings: null }),
    o({ id: 'o-family', label: 'family', membershipType: 'FAMILY', durationValue: 1, durationLabel: '1 month', price: '2500.00', effectiveMonthly: 2500, savings: null,
      familyPlan: { id: 'fp', capacity: 5, minMembers: 2, maxMembers: 5, summary: ['5% off for 2–3 members'] } }),
    o({ id: 'o-q', label: 'Quarterly', durationValue: 3, durationLabel: '3 months', price: '6300.00', effectiveMonthly: 2100,
      savings: { amount: 1200, percent: 16, comparisonLabel: '3 months at monthly price' } }),
    o({ id: 'o-a', label: 'Annual', durationValue: 12, durationLabel: '12 months', price: '24000.00', effectiveMonthly: 2000,
      savings: { amount: 6000, percent: 20, comparisonLabel: '12 months at monthly price' } }),
  ],
} as any
const branch = { id: 'br-1', branchName: 'Main Branch', address: 'Street 1' }
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>{ui}</QueryClientProvider>)
const quote = (over: Record<string, unknown> = {}) => ({
  quoteId: 'q-1', expiresAt: '2099-01-01T00:00:00.000Z', currency: 'PKR', durationLabel: '3 months', effectiveMonthly: 2100, joiningFeeIncluded: true,
  taxLine: null, total: '7800.00',
  lines: [
    { type: 'MEMBERSHIP', description: 'Quarterly', amount: '6300.00' },
    { type: 'JOINING_FEE', description: 'Joining fee', amount: '1500.00' },
  ],
  period: { startDate: '2026-12-24', endDate: '2027-03-24' },
  ...over,
})

beforeEach(() => {
  vi.spyOn(discoveryApi, 'getPaymentDetails').mockResolvedValue({ bankName: 'Meezan', accountTitle: 'Iron Gym', accountNumber: '0123', iban: null, jazzCashNumber: null, easyPaisaNumber: null } as any)
})
afterEach(() => vi.restoreAllMocks())

describe('plan card: the duration chooser', () => {
  it('offers 1, 3 and 12 months with their prices, per-month rates and saving text; the family option is not a duration', () => {
    wrap(<PlanCard plan={essential} onSubscribe={() => {}} />)
    const rows = screen.getAllByRole('radio')
    expect(rows).toHaveLength(3)
    expect(rows[0]).toHaveTextContent('1 monthRs 2,500')
    expect(within(rows[0]).queryByTestId('duration-per-month-o-default')).toBeNull()
    expect(rows[1]).toHaveTextContent('3 monthsRs 6,300')
    expect(screen.getByTestId('duration-per-month-o-q')).toHaveTextContent('Rs 2,100 per month')
    expect(screen.getByTestId('duration-saving-o-q')).toHaveTextContent('Save Rs 1,200 3 months at monthly price')
    expect(rows[2]).toHaveTextContent('12 monthsRs 24,000')
    expect(screen.getByTestId('duration-per-month-o-a')).toHaveTextContent('Rs 2,000 per month')
    expect(screen.getByTestId('duration-saving-o-a')).toHaveTextContent('Save Rs 6,000 12 months at monthly price')
    expect(rows[0]).toHaveAttribute('aria-checked', 'true')
  })

  it('choosing 12 months hands that option to Subscribe', () => {
    const onSubscribe = vi.fn()
    wrap(<PlanCard plan={essential} onSubscribe={onSubscribe} />)
    fireEvent.click(screen.getByTestId('duration-o-a'))
    expect(screen.getByTestId('plan-price')).toHaveTextContent('24,000')
    fireEvent.click(screen.getByRole('button', { name: 'Subscribe Now' }))
    expect(onSubscribe).toHaveBeenCalledWith(essential, essential.pricingOptions[3])
  })
})

describe('confirm dialog: the chosen duration', () => {
  const dialog = () =>
    wrap(<SubscribeFlowDialog open onOpenChange={() => {}} plan={essential} option={essential.pricingOptions[2]} branch={branch} businessId="gym-1" />)

  it('quotes with the chosen pricingOptionId and prints duration, price, joining fee, total and period', async () => {
    const get = vi.spyOn(subscriptionsApi, 'getQuote').mockResolvedValue(readQuote(quote()))
    dialog()
    expect(await screen.findByTestId('quote-total')).toHaveTextContent('7,800')
    expect(get).toHaveBeenCalledWith({ planId: 'plan-e', businessId: 'gym-1', branchId: 'br-1', pricingOptionId: 'o-q', membershipType: 'INDIVIDUAL' })
    expect(screen.getByTestId('quote-duration')).toHaveTextContent('3 months')
    expect(screen.getByTestId('quote-line-MEMBERSHIP')).toHaveTextContent('6,300')
    expect(screen.getByTestId('quote-line-JOINING_FEE')).toHaveTextContent('1,500')
    expect(screen.getByTestId('quote-period')).toHaveTextContent('Dec 24, 2026')
  })

  it('the generic option label "Default" is written "Plan price"; a named option keeps its label', async () => {
    vi.spyOn(subscriptionsApi, 'getQuote').mockResolvedValue(readQuote(quote({
      durationLabel: '1 month', lines: [{ type: 'MEMBERSHIP', description: 'Default', amount: '2500.00' }, { type: 'JOINING_FEE', description: 'Joining fee', amount: '1500.00' }], total: '4000.00',
    })))
    const { unmount } = wrap(<SubscribeFlowDialog open onOpenChange={() => {}} plan={essential} option={essential.pricingOptions[0]} branch={branch} businessId="gym-1" />)
    const line = await screen.findByTestId('quote-line-MEMBERSHIP')
    expect(line).toHaveTextContent('Plan price')
    expect(line).not.toHaveTextContent('Default')
    unmount()
    vi.spyOn(subscriptionsApi, 'getQuote').mockResolvedValue(readQuote(quote()))
    dialog()
    expect(await screen.findByTestId('quote-line-MEMBERSHIP')).toHaveTextContent('Quarterly')
  })
})
