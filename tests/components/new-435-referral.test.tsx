import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SubscribeFlowDialog } from '@/components/features/subscribe-flow-dialog'
import { ReferralInvitation } from '@/components/features/referral-invitation'
import { subscriptionsApi } from '@/lib/api/subscriptions'
import { referralsApi } from '@/lib/api/referrals'
import { discoveryApi } from '@/lib/api/discovery'
import { ERROR_COPY_FALLBACK, resolveApiError } from '@/lib/api/error-copy'
import { readQuote } from '@/lib/pricing'

/** NEW-435: the invited friend on the website. The server decides eligibility and price; the browser shows. */
let authed = false
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}))
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }))
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ user: authed ? { id: 'u1' } : null, isAuthenticated: authed, isLoading: false }) }))

const INV = '11111111-1111-4111-8111-111111111111'
const plan = { id: 'plan-1', businessId: 'gym-1', branchId: 'br-1', name: 'Monthly Pass', price: 3000, currency: 'PKR', status: 'ACTIVE' } as any
const branch = { id: 'br-1', branchName: 'Main Branch', address: 'Street 1' }
const individual = { id: 'opt-1', membershipType: 'INDIVIDUAL', price: '3000.00' } as any
const family = { id: 'opt-f', membershipType: 'FAMILY', price: '8000.00' } as any

const baseQuote = {
  quoteId: 'q-1', expiresAt: '2099-01-01T00:00:00.000Z', currency: 'PKR', durationLabel: '1 month', effectiveMonthly: '3000.00',
  joiningFeeIncluded: true, subtotal: '3500.00', discountTotal: '0.00', taxLine: null, total: '3500.00',
  lines: [
    { type: 'MEMBERSHIP', description: 'Monthly Pass', amount: '3000.00' },
    { type: 'JOINING_FEE', description: 'Joining fee', amount: '500.00' },
  ],
  period: null,
}
const referralQuote = {
  ...baseQuote, quoteId: 'q-2', discountTotal: '300.00', total: '3200.00',
  lines: [
    ...baseQuote.lines,
    { type: 'DISCOUNT', description: 'Referral discount (referred by Sara K.)', amount: '-300.00', metadata: { eligibilityKind: 'REFERRAL', partnerId: 'p1', invitationId: INV } },
  ],
  referral: { eligible: true, invitationId: INV, partnerDisplayName: 'Sara K.' },
}
const fallbackQuote = { ...baseQuote, referral: { eligible: false, messageCode: 'referral_unavailable' } }

const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)
const open = (option: any = individual) =>
  wrap(<SubscribeFlowDialog open onOpenChange={() => {}} plan={plan} option={option} branch={branch} businessId="gym-1" />)

let getQuote: ReturnType<typeof vi.spyOn>
let getOffer: ReturnType<typeof vi.spyOn>
let create: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
  authed = false
  getQuote = vi.spyOn(subscriptionsApi, 'getQuote').mockImplementation(async (p: any) =>
    readQuote(p.referralInvitationId ? referralQuote : baseQuote))
  getOffer = vi.spyOn(referralsApi, 'getOffer').mockResolvedValue({ eligible: true, invitationId: INV, partnerDisplayName: 'Sara K.' })
  create = vi.spyOn(subscriptionsApi, 'createSubscription').mockResolvedValue({
    success: true, data: { subscription: { id: 'sub-1' }, payment: { id: 'pay-0', amount: '3200.00', currency: 'PKR' }, invoice: {} },
  } as any)
  vi.spyOn(discoveryApi, 'getPaymentDetails').mockResolvedValue({ bankName: 'M', accountTitle: 'T', accountNumber: '1', iban: null } as any)
})

describe('invitation link page', () => {
  it('explains the offer, offers sign up and log in, and remembers the invitation', () => {
    render(<ReferralInvitation invitationId={INV} />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/invited/i)
    expect(screen.getByRole('link', { name: 'Sign up' }).getAttribute('href')).toBe('/auth/register')
    expect(screen.getByRole('link', { name: 'Log in' }).getAttribute('href')).toMatch(/^\/auth\/login/)
    expect(screen.getByText(/Verify that email address/)).toBeTruthy()
    expect(window.localStorage.getItem('gymsera_referral_invitation')).toBe(INV)
    // No phone, OTP or SMS path, no price.
    expect(document.body.textContent).not.toMatch(/phone|\bsms\b|\botp\b|\bPKR\b|\bRs\b/i)
  })

  it('a malformed id shows a generic message and stores nothing', () => {
    render(<ReferralInvitation invitationId="not-an-id" />)
    expect(screen.getByTestId('referral-invalid')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Sign up' })).toBeNull()
    expect(window.localStorage.getItem('gymsera_referral_invitation')).toBeNull()
  })

  it('a logged-in visitor is sent to find a gym instead', () => {
    authed = true
    render(<ReferralInvitation invitationId={INV} />)
    expect(screen.getByRole('link', { name: 'Find a gym' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Sign up' })).toBeNull()
  })
})

describe('Referral offer row in the subscribe review', () => {
  it('shows the server DISCOUNT line as "Referral offer" and sends the invitation with the booking', async () => {
    window.localStorage.setItem('gymsera_referral_invitation', INV)
    open()
    const row = await screen.findByTestId('quote-referral-offer')
    expect(row.textContent).toContain('Referral offer')
    expect(row.textContent).toContain('Referral discount (referred by Sara K.)')
    expect(getOffer).toHaveBeenCalledWith({ businessId: 'gym-1', branchId: 'br-1', pricingOptionId: 'opt-1', referralInvitationId: INV })
    expect(getQuote).toHaveBeenCalledWith(expect.objectContaining({ referralInvitationId: INV, pricingOptionId: 'opt-1' }))
    // The joining fee row is still the server's full line, and the total is the server's total.
    expect(screen.getByTestId('quote-line-JOINING_FEE').textContent).toContain('500')
    expect(screen.getByTestId('quote-total').textContent).toContain('3,200')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue to payment' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment' }))
    await waitFor(() => expect(create).toHaveBeenCalled())
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      quoteId: 'q-2', pricingOptionId: 'opt-1', membershipType: 'INDIVIDUAL', referralInvitationId: INV,
    }))
    await waitFor(() => expect(window.localStorage.getItem('gymsera_referral_invitation')).toBeNull())
  })

  it('shows no referral row and sends nothing when no invitation was remembered', async () => {
    open()
    await screen.findByTestId('quote-total')
    expect(screen.queryByTestId('quote-referral-offer')).toBeNull()
    expect(screen.queryByTestId('referral-unavailable-note')).toBeNull()
    expect(getOffer).not.toHaveBeenCalled()
    expect(getQuote.mock.calls[0][0]).not.toHaveProperty('referralInvitationId')
  })

  it('a family option shows nothing and never asks for an offer', async () => {
    window.localStorage.setItem('gymsera_referral_invitation', INV)
    open(family)
    await screen.findByTestId('quote-total')
    expect(getOffer).not.toHaveBeenCalled()
    expect(screen.queryByTestId('quote-referral-offer')).toBeNull()
    expect(screen.queryByTestId('referral-unavailable-note')).toBeNull()
    expect(getQuote.mock.calls[0][0]).not.toHaveProperty('referralInvitationId')
  })

  it('an ineligible offer falls back to the normal quote with a generic note', async () => {
    window.localStorage.setItem('gymsera_referral_invitation', INV)
    getOffer.mockResolvedValue({ eligible: false, messageCode: 'referral_unavailable' })
    open()
    await screen.findByTestId('quote-total')
    expect(screen.getByTestId('referral-unavailable-note').textContent).toMatch(/isn't available/)
    expect(screen.queryByTestId('quote-referral-offer')).toBeNull()
    expect(getQuote.mock.calls[0][0]).not.toHaveProperty('referralInvitationId')
  })

  it('a failing offer call also falls back instead of blocking the purchase', async () => {
    window.localStorage.setItem('gymsera_referral_invitation', INV)
    getOffer.mockRejectedValue(new Error('network'))
    open()
    await screen.findByTestId('quote-total')
    expect(screen.getByTestId('referral-unavailable-note')).toBeTruthy()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue to payment' })).toBeEnabled())
  })

  it('a quote that drops the referral shows the standard quote and the note', async () => {
    window.localStorage.setItem('gymsera_referral_invitation', INV)
    getQuote.mockImplementation(async () => readQuote(fallbackQuote))
    open()
    await screen.findByTestId('quote-total')
    expect(screen.getByTestId('referral-unavailable-note')).toBeTruthy()
    expect(screen.queryByTestId('quote-referral-offer')).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Continue to payment' }))
    await waitFor(() => expect(create).toHaveBeenCalled())
    expect(create.mock.calls[0][0]).not.toHaveProperty('referralInvitationId')
  })

  it('stale_quote on the booking refreshes the quote and asks for confirmation again', async () => {
    window.localStorage.setItem('gymsera_referral_invitation', INV)
    // The server re-evaluates on the refresh and no longer honours the referral.
    let stale = false
    create.mockImplementationOnce(async () => { stale = true; throw { response: { data: { error: { code: 'stale_quote', message: 'x' } } } } })
    getQuote.mockImplementation(async () => readQuote(stale ? fallbackQuote : referralQuote))
    open()
    await screen.findByTestId('quote-referral-offer')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue to payment' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment' }))
    await screen.findByTestId('price-changed-notice')
    await waitFor(() => expect(getQuote.mock.calls.length).toBeGreaterThanOrEqual(2))
    expect(await screen.findByRole('button', { name: 'Confirm new price' })).toBeTruthy()
    expect(screen.queryByTestId('quote-referral-offer')).toBeNull()
  })

  it('a refused invitation on the booking falls back to a fresh standard quote, generic, and is not retried silently', async () => {
    window.localStorage.setItem('gymsera_referral_invitation', INV)
    create.mockRejectedValueOnce({ response: { data: { error: { code: 'referral_invitation_unavailable', message: 'x' } } } })
    open()
    await screen.findByTestId('quote-referral-offer')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue to payment' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment' }))
    expect(await screen.findByRole('button', { name: 'Confirm new price' })).toBeTruthy()
    await waitFor(() => expect(screen.queryByTestId('quote-referral-offer')).toBeNull())
    expect(screen.getByTestId('referral-unavailable-note')).toBeTruthy()
    expect(create).toHaveBeenCalledTimes(1)
    expect(window.localStorage.getItem('gymsera_referral_invitation')).toBeNull()
  })
})

describe('referral error copy', () => {
  const codes = [
    'referral_invitation_unavailable', 'referral_limit_reached', 'referral_partner_inactive',
    'referral_programme_disabled', 'referral_member_ineligible', 'referral_option_ineligible', 'stale_quote',
  ]
  it.each(codes)('%s has English, Urdu and Arabic copy', (code) => {
    const e = ERROR_COPY_FALLBACK[code]
    expect(e).toBeTruthy()
    expect(e.en.length).toBeGreaterThan(10)
    expect(e.ur).toMatch(/[؀-ۿ]/)
    expect(e.ar).toMatch(/[؀-ۿ]/)
  })
  it('never reveals whether an account, contact or membership exists', () => {
    for (const code of codes.filter((c) => c.startsWith('referral_'))) {
      expect(ERROR_COPY_FALLBACK[code].en).not.toMatch(/account|email|phone|already (a )?member|registered|not found/i)
    }
  })
  it('resolves by locale', () => {
    const err = { response: { data: { error: { code: 'referral_limit_reached' } } } }
    expect(resolveApiError(err, 'ar').message).toBe(ERROR_COPY_FALLBACK.referral_limit_reached.ar)
    expect(resolveApiError(err, 'ur').message).toBe(ERROR_COPY_FALLBACK.referral_limit_reached.ur)
  })
})
