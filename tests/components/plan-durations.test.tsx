import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, within, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PlanCard } from '@/components/features/plan-card'
import { SubscribeFlowDialog } from '@/components/features/subscribe-flow-dialog'
import { subscriptionsApi } from '@/lib/api/subscriptions'
import { discoveryApi } from '@/lib/api/discovery'
import { QuoteBreakdown } from '@/components/features/quote-breakdown'
import { readQuote, PRICING_COPY, priceText, dirOf, periodText } from '@/lib/pricing'
import fs from 'fs'
import path from 'path'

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
      familyPlan: { id: 'fp', capacity: 5, minMembers: 2, maxMembers: 5, summary: ['5% off for 2 to 3 members'] } }),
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

  it('shows the server discount price and label, and uses its discounted monthly equivalent', () => {
    const discounted = { ...essential, pricingOptions: essential.pricingOptions.map((option: any) => option.id === 'o-q'
      ? { ...option, discount: { type: 'PERCENT', value: 16, label: '16% off', amount: 1008, priceBefore: 6300, priceAfter: 5292, monthlyBefore: 2100, monthlyAfter: 1764 } }
      : option) }
    wrap(<PlanCard plan={discounted} onSubscribe={() => {}} />)
    const row = screen.getByTestId('duration-o-q')
    expect(row).toHaveTextContent('Rs 6,300')
    expect(row).toHaveTextContent('Rs 5,292')
    expect(screen.getByTestId('duration-discount-o-q')).toHaveTextContent('16% off')
    fireEvent.click(row)
    expect(screen.getByTestId('plan-price')).toHaveTextContent('5,292')
    expect(screen.getByTestId('plan-discount-price')).toHaveTextContent('Rs 6,300')
    expect(screen.getByTestId('plan-effective-monthly')).toHaveTextContent('Rs 1,764')
  })

  it('shows the server-computed discount in the selected price and duration row', () => {
    const discounted = { ...essential, pricingOptions: essential.pricingOptions.map((option: any) => option.id === 'o-q'
      ? { ...option, discount: { type: 'PERCENT', value: 16, label: '16% off', amount: 1008, priceBefore: 6300, priceAfter: 5292, monthlyBefore: 2100, monthlyAfter: 1764 } }
      : option) }
    wrap(<PlanCard plan={discounted} onSubscribe={() => {}} />)
    const row = screen.getByTestId('duration-o-q')
    expect(row).toHaveTextContent('Rs 6,300')
    expect(row).toHaveTextContent('Rs 5,292')
    expect(screen.getByTestId('duration-discount-o-q')).toHaveTextContent('16% off')
    fireEvent.click(row)
    expect(screen.getByTestId('plan-price')).toHaveTextContent('5,292')
    expect(screen.getByTestId('plan-discount-price')).toHaveTextContent('Rs 6,300')
    expect(screen.getByTestId('plan-effective-monthly')).toHaveTextContent('Rs 1,764')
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

const FIXED_LEFT_RIGHT = /(^|\s)(text-left|text-right|ml-|mr-|pl-|pr-|left-|right-|float-left|float-right)/

describe('localized copy', () => {
  it('every client-written string has English, Urdu and Arabic', () => {
    for (const [key, entry] of Object.entries(PRICING_COPY)) {
      for (const l of ['en', 'ur', 'ar'] as const) expect(entry[l], `${key}.${l}`).toBeTruthy()
      expect(entry.ur).not.toBe(entry.en)
      expect(entry.ar).not.toBe(entry.en)
    }
  })

  it('the components take their wording from the copy table, not from literals', () => {
    for (const f of ['plan-card.tsx', 'quote-breakdown.tsx']) {
      const src = fs.readFileSync(path.join(process.cwd(), 'src/components/features', f), 'utf8')
      expect(src, f).not.toMatch(/per month|Plan price|\} durations/)
      expect(src, f).toContain('priceText(')
    }
  })

  it('Arabic and Urdu rows use the copy table; the server English comparison sentence is not shown', () => {
    for (const l of ['ar', 'ur'] as const) {
      const { unmount } = wrap(<PlanCard plan={essential} onSubscribe={() => {}} locale={l} />)
      expect(screen.getByTestId('duration-per-month-o-q').textContent).not.toContain('per month')
      const saving = screen.getByTestId('duration-saving-o-q').textContent ?? ''
      expect(saving).toContain(periodText('MONTH', 3, l)!)
      expect(saving).not.toContain('monthly price')
      expect(saving).not.toContain('Save')
      expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-label', priceText('durations', l, { name: 'Essential' }))
      unmount()
    }
    wrap(<PlanCard plan={essential} onSubscribe={() => {}} />)
    expect(screen.getByTestId('duration-saving-o-q')).toHaveTextContent('Save Rs 1,200 3 months at monthly price')
  })

  it('"Default" becomes the localized "Plan price" only when the server label is the generic one', () => {
    const q = (description: string) => readQuote(quote({ lines: [{ type: 'MEMBERSHIP', description, amount: '2500.00' }] }))
    const { unmount } = wrap(<QuoteBreakdown quote={q('Default')} locale="ar" />)
    expect(screen.getByTestId('quote-line-MEMBERSHIP')).toHaveTextContent(PRICING_COPY.planPrice.ar)
    unmount()
    wrap(<QuoteBreakdown quote={q('Quarterly')} locale="ar" />)
    expect(screen.getByTestId('quote-line-MEMBERSHIP')).toHaveTextContent('Quarterly')
    expect(screen.getByTestId('quote-line-MEMBERSHIP')).not.toHaveTextContent(PRICING_COPY.planPrice.ar)
  })
})

describe('direction', () => {
  it('Urdu and Arabic render the rows and the quote right-to-left; English stays left-to-right', () => {
    expect(dirOf('en')).toBe('ltr')
    for (const l of ['ar', 'ur'] as const) {
      const { unmount } = wrap(<><PlanCard plan={essential} locale={l} /><QuoteBreakdown quote={readQuote(quote())} locale={l} /></>)
      expect(screen.getByTestId('plan-durations')).toHaveAttribute('dir', 'rtl')
      expect(screen.getByTestId('quote-breakdown')).toHaveAttribute('dir', 'rtl')
      unmount()
    }
    wrap(<PlanCard plan={essential} />)
    expect(screen.getByTestId('plan-durations')).toHaveAttribute('dir', 'ltr')
  })

  it('the rows and the quote use logical alignment only (no left/right classes)', () => {
    wrap(<><PlanCard plan={essential} /><QuoteBreakdown quote={readQuote(quote())} /></>)
    const nodes = [...screen.getByTestId('plan-durations').querySelectorAll('*'), ...screen.getByTestId('quote-breakdown').querySelectorAll('*'), screen.getByTestId('plan-durations')]
    for (const n of nodes) expect(n.getAttribute('class') ?? '', n.outerHTML.slice(0, 80)).not.toMatch(FIXED_LEFT_RIGHT)
    expect(screen.getAllByRole('radio')[0].className).toContain('text-start')
  })
})

describe('375 px phone', () => {
  it('the rows fill the card width and carry no fixed width, so nothing overflows', () => {
    Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true })
    window.dispatchEvent(new Event('resize'))
    wrap(<PlanCard plan={essential} />)
    for (const r of screen.getAllByRole('radio')) {
      expect(r.className).toContain('w-full')
      expect(r.className).not.toMatch(/(^|\s)(w-\[|min-w-|whitespace-nowrap)/)
    }
    expect(screen.getByTestId('plan-durations').className).not.toMatch(/flex-nowrap|overflow-x/)
  })
})

describe('keyboard: one radio group', () => {
  const rows = () => screen.getAllByRole('radio')
  it('only the checked row is a tab stop', () => {
    wrap(<PlanCard plan={essential} />)
    expect(rows().map((r) => r.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
  })

  it('arrow keys move focus and select; they wrap; Home and End jump', () => {
    const onSubscribe = vi.fn()
    wrap(<PlanCard plan={essential} onSubscribe={onSubscribe} />)
    rows()[0].focus()
    fireEvent.keyDown(rows()[0], { key: 'ArrowDown' })
    expect(rows()[1]).toHaveAttribute('aria-checked', 'true')
    expect(document.activeElement).toBe(rows()[1])
    expect(rows().map((r) => r.getAttribute('tabindex'))).toEqual(['-1', '0', '-1'])
    fireEvent.keyDown(rows()[1], { key: 'ArrowRight' })
    expect(document.activeElement).toBe(rows()[2])
    fireEvent.keyDown(rows()[2], { key: 'ArrowDown' })
    expect(document.activeElement).toBe(rows()[0])
    fireEvent.keyDown(rows()[0], { key: 'ArrowUp' })
    expect(document.activeElement).toBe(rows()[2])
    fireEvent.keyDown(rows()[2], { key: 'Home' })
    expect(rows()[0]).toHaveAttribute('aria-checked', 'true')
    fireEvent.keyDown(rows()[0], { key: 'End' })
    expect(rows()[2]).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Subscribe Now' }))
    expect(onSubscribe).toHaveBeenCalledWith(essential, essential.pricingOptions[3])
  })

  it('Space selects the focused row', () => {
    wrap(<PlanCard plan={essential} />)
    rows()[1].focus()
    fireEvent.keyDown(rows()[1], { key: ' ' })
    expect(rows()[1]).toHaveAttribute('aria-checked', 'true')
  })

  it('in a right-to-left page the horizontal arrows swap', () => {
    wrap(<PlanCard plan={essential} locale="ar" />)
    rows()[0].focus()
    fireEvent.keyDown(rows()[0], { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(rows()[1])
    fireEvent.keyDown(rows()[1], { key: 'ArrowRight' })
    expect(document.activeElement).toBe(rows()[0])
  })
})
