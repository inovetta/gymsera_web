import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import fs from 'fs'
import path from 'path'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PlanCard } from '@/components/features/plan-card'
import { QuoteBreakdown } from '@/components/features/quote-breakdown'
import { readQuote, priceText, PRICING_COPY, periodText, PriceLocale } from '@/lib/pricing'

/**
 * The localization guard. The plan card, the duration rows and the quote breakdown are rendered in en, ur and ar. In ur and ar no
 * known English label may appear once the SERVER's own text (names, option labels, descriptions, summaries) is taken out. In en
 * the labels must all still be there. The list below is maintained by hand: add a label whenever a component gains one.
 */
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), useParams: () => ({}) }))
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }))
afterEach(cleanup)

/** Text the server sends, shown as sent in every language. It is removed before the scan. */
const SERVER_TEXT = ['Essential', 'Gym access without locker or treadmill.', 'Quarterly', 'Annual', 'Default', '1 month', '3 months', '12 months',
  '5% off for 2 to 3 members', '3 months at monthly price', '12 months at monthly price', 'Referral 10% off', 'Duration discount', 'Sales tax']

const ENGLISH_LABELS = ['Save', 'per month', 'a month', 'From ', 'Duration', 'Total', 'Period', 'Plan price', 'Subscribe Now', 'Start Free Trial', 'Trial Plan',
  'Full gym access', 'Locker room access', 'Free parking', 'Up to', 'visits', 'Freeze up to', 'joining fee', 'Joining fee', 'Security deposit', 'Women only',
  'Men only', 'Referral offer', 'That is', 'one-time', 'renew', 'monthly price', 'members', 'Family plan', 'Start a family plan', 'The price depends', 'durations',
  ' to ', ' over ', 'Month', 'Day']

const o = (x: Record<string, unknown>) => ({ status: 'ACTIVE', membershipType: 'INDIVIDUAL', currency: 'PKR', durationUnit: 'MONTH', ...x }) as any
const base = { businessId: 'g', branchId: 'b', durationType: 'MONTHLY', durationValue: 1, price: '2500.00', joiningFee: '1500.00', securityFee: '0.00', currency: 'PKR', freezeLimitDays: 0, isTrial: false } as any
const withOptions = {
  ...base, id: 'p1', name: 'Essential', description: 'Gym access without locker or treadmill.', startingPrice: '2500.00', audience: 'WOMEN', visitLimit: 12, freezeLimitDays: 7,
  savings: { amount: 1200, percent: 16, comparisonLabel: '3 months at monthly price' },
  pricingOptions: [
    o({ id: 'a', label: 'Default', durationValue: 1, durationLabel: '1 month', price: '2500.00', effectiveMonthly: 2500, savings: null }),
    o({ id: 'b', label: 'Quarterly', durationValue: 3, durationLabel: '3 months', price: '6300.00', effectiveMonthly: 2100, savings: { amount: 1200, percent: 16, comparisonLabel: '3 months at monthly price' } }),
    o({ id: 'c', label: 'Annual', durationValue: 12, durationLabel: '12 months', price: '24000.00', effectiveMonthly: 2000, savings: { amount: 6000, percent: 20, comparisonLabel: '12 months at monthly price' } }),
    o({ id: 'f', label: 'Family', membershipType: 'FAMILY', durationValue: 1, durationLabel: '1 month', price: '2500.00', familyPlan: { id: 'fp', capacity: 5, minMembers: 2, maxMembers: 5, summary: ['5% off for 2 to 3 members'] } }),
  ],
}
const trial = { ...withOptions, id: 'p2', isTrial: true, audience: 'MEN', visitLimit: null, freezeLimitDays: 0 }
const legacy = { ...base, id: 'p3', name: 'Essential', pricingOptions: undefined, startingPrice: undefined, savings: undefined }
const quote = readQuote({
  quoteId: 'q', expiresAt: '2099-01-01T00:00:00Z', currency: 'PKR', durationLabel: '3 months', effectiveMonthly: 2100, joiningFeeIncluded: true, taxLine: { type: 'TAX', description: 'Sales tax', amount: '10.00' }, total: '8000.00',
  lines: [
    { type: 'MEMBERSHIP', description: 'Default', amount: '6300.00' },
    { type: 'JOINING_FEE', description: 'Joining fee', amount: '1500.00' },
    { type: 'SECURITY_DEPOSIT', description: 'Security deposit', amount: '200.00' },
    { type: 'DISCOUNT', description: 'Referral 10% off', amount: '-10.00', metadata: { eligibilityKind: 'REFERRAL' } },
    { type: 'DISCOUNT', description: 'Duration discount', amount: '-5.00' },
  ],
  period: { startDate: '2026-12-24', endDate: '2027-03-24' },
})

function renderAll(locale: PriceLocale): string {
  const qc = new QueryClient()
  const out: string[] = []
  for (const ui of [
    <PlanCard key="1" plan={withOptions} locale={locale} onStartFamily={() => {}} />,
    <PlanCard key="2" plan={trial} locale={locale} />,
    <PlanCard key="3" plan={legacy} locale={locale} />,
    <QuoteBreakdown key="4" quote={quote} locale={locale} />,
  ]) {
    const { container, unmount } = render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
    out.push(container.innerHTML.replace(/<[^>]+>/g, (tag) => tag.replace(/(class|data-testid)="[^"]*"/g, '')) + ' ' + (container.textContent ?? ''))
    unmount()
  }
  return out.join('\n').replace(/[\u00a0\u202f]/g, ' ')
}
const withoutServerText = (html: string) => SERVER_TEXT.reduce((acc, t) => acc.split(t).join(''), html)

describe('localization guard', () => {
  for (const l of ['ur', 'ar'] as const) {
    it(`${l}: no English label appears outside the server's own text`, () => {
      const text = withoutServerText(renderAll(l))
      const found = ENGLISH_LABELS.filter((label) => text.includes(label))
      expect(found, `English left in ${l}`).toEqual([])
    })

    it(`${l}: the localized labels are really there`, () => {
      const html = renderAll(l)
      for (const key of ['trialPlan', 'subscribeNow', 'startTrial', 'featAccess', 'featLocker', 'featParking', 'audWomen', 'audMen', 'quoteDuration', 'quoteTotal', 'quotePeriod',
        'planPrice', 'referralOffer', 'lineJoiningFee', 'lineSecurityDeposit', 'quoteJoiningNote'] as const) {
        expect(html, `${l}.${key}`).toContain(PRICING_COPY[key][l])
      }
      expect(html).toContain(priceText('upToVisits', l, { n: '12' }))
      expect(html).toContain(priceText('freezeUpTo', l, { n: '7' }))
      expect(html).toContain(periodText('MONTH', 3, l)!)
    })
  }

  it('en: every label is still there, and the server sentence is kept', () => {
    const html = renderAll('en')
    for (const label of ['Trial Plan', 'Subscribe Now', 'Start Free Trial', 'Full gym access', 'Locker room access', 'Free parking', 'Women only', 'Men only', 'per month', 'a month', 'From Rs 2,500',
      'Save 16% 3 months at monthly price', 'Save Rs 1,200 3 months at monthly price', 'Up to 12 visits', 'Freeze up to 7 days', '+ Rs 1,500 joining fee', '2 to 5 members',
      'Duration', 'Total', 'Period', 'Plan price', 'Referral offer', 'Joining fee', 'Security deposit', 'That is Rs 2,100 a month.', 'one-time joining fee', 'Essential durations']) {
      expect(html, label).toContain(label)
    }
  })

  it('the quote breakdown has no raw text prop: a title passed in is never printed', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src/components/features/quote-breakdown.tsx'), 'utf8')
    expect(src).not.toMatch(/\btitle\b/)
    const Q = QuoteBreakdown as unknown as React.ComponentType<Record<string, unknown>>
    const { container } = render(<Q quote={quote} locale="ar" title="Your price" />)
    expect(container.textContent).not.toContain('Your price')
  })
})
