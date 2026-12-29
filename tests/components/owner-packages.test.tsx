import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import ForGymOwnersPage from '@/app/(public)/for-gym-owners/page'
import { billingPlansApi } from '@/lib/api/billing-plans'
import { branchCountText } from '@/lib/owner-plans'
import fs from 'fs'
import path from 'path'

vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }))

const plan = (x: Record<string, unknown>) => ({ id: 'p', currency: 'PKR', ...x }) as any
// Deliberately NOT the old seeded numbers: whatever the API sends is what must be shown.
const API = [
  plan({ id: 'b3', branchCount: 3, tierName: 'Professional', monthlyPrice: 7777, annualPrice: 77000 }),
  plan({ id: 'b1', branchCount: 1, tierName: 'Starter', monthlyPrice: 3333, annualPrice: 33000 }),
]
const view = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={qc}><ForGymOwnersPage /></QueryClientProvider>)
}
const flat = (el: HTMLElement) => (el.textContent || '').replace(/[  ]/g, ' ')

beforeEach(() => vi.restoreAllMocks())

describe('for-gym-owners packages', () => {
  it('shows the plans the API sends, cheapest first, singular for one branch', async () => {
    vi.spyOn(billingPlansApi, 'getPlans').mockResolvedValue({ success: true, message: '', data: { plans: API } } as any)
    view()
    const cards = await screen.findAllByTestId('owner-plan')
    expect(cards).toHaveLength(2)
    expect(flat(cards[0])).toContain('Starter')
    expect(flat(cards[0])).toContain('Rs 3,333')
    expect(flat(cards[0])).toContain('Rs 33,000')
    expect(flat(cards[0])).toContain('1 branch')
    expect(flat(cards[0])).not.toContain('1 branches')
    expect(flat(cards[1])).toContain('3 branches')
    expect(flat(cards[1])).toContain('Rs 7,777')
    expect(cards[0].querySelector('a')?.getAttribute('href')).toBe('/gym-owner/register')
  })

  it.each([
    ['empty list', () => vi.spyOn(billingPlansApi, 'getPlans').mockResolvedValue({ success: true, message: '', data: { plans: [] } } as any)],
    ['API error', () => vi.spyOn(billingPlansApi, 'getPlans').mockRejectedValue(new Error('down'))],
    ['plans without prices', () => vi.spyOn(billingPlansApi, 'getPlans').mockResolvedValue({ success: true, message: '', data: { plans: [plan({ id: 'x', branchCount: 1 })] } } as any)],
  ])('%s: neutral contact state and no numbers', async (_n, arrange) => {
    arrange()
    view()
    const box = await screen.findByTestId('pricing-contact')
    expect(flat(box)).toContain('Contact us for pricing')
    await waitFor(() => expect(screen.queryByTestId('owner-plans')).toBeNull())
    const section = document.getElementById('pricing')!
    expect(/\d/.test(flat(section.querySelector('[data-testid="pricing-contact"]') as HTMLElement))).toBe(false)
    expect(flat(section)).not.toMatch(/4,?999|9,?999|24,?999/)
  })

  it('singular wording', () => {
    expect(branchCountText(1)).toBe('1 branch')
    expect(branchCountText(2)).toBe('2 branches')
    expect(branchCountText(10)).toBe('10 branches')
  })

  it('the page has no price or limit of its own', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src/app/(public)/for-gym-owners/page.tsx'), 'utf8')
    expect(src).not.toMatch(/4,?999|9,?999|24,?999/)
    expect(src).not.toMatch(/Up to \{/)
    expect(src).not.toContain('Most Popular')
  })
})
