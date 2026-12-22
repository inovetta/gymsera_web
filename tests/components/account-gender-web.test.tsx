import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import ProfilePage from '@/app/(dashboard)/profile/page'
import { AccountGenderNotice, genderIssueOf } from '@/components/features/account-gender-notice'
import { ErrorState } from '@/components/features/error-state'
import { ProfileGenderNote } from '@/components/features/profile-gender-note'
import { SubscribeFlowDialog } from '@/components/features/subscribe-flow-dialog'
import { SubscriptionCard } from '@/components/features/subscription-card'
import { FamilyBuilder } from '@/components/features/family-builder'
import { subscriptionsApi } from '@/lib/api/subscriptions'
import { discoveryApi } from '@/lib/api/discovery'
import { meApi } from '@/lib/api/me'
import { ACCOUNT_GENDER_COPY, genderProfileHref, genderText, safeReturnTo } from '@/lib/account-gender'
import { readQuote } from '@/lib/pricing'

/**
 * Account-level gender (gymsera_be docs/changes/ACCOUNT-GENDER.md, PR #286): the traveller's gender lives on the account
 * and the server decides eligibility. The website explains 409 profile_gender_required, 409 plan_audience_mismatch and
 * 503 gender_lookup_unavailable (purchase and renewal), sends the traveller to the profile gender field and back,
 * and never prefills a family member from the payer.
 */
const push = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/gyms/gym-1/branches/br-1',
}))
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }))
const toast = vi.fn()
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }))

const plan = {
  id: 'plan-1', businessId: 'gym-1', branchId: 'br-1', name: 'Women Only', durationType: 'MONTHLY', durationValue: 1,
  price: 3000, currency: 'PKR', status: 'ACTIVE', audience: 'WOMEN',
} as any
const branch = { id: 'br-1', branchName: 'Main Branch', address: 'Street 1' }
const quote = readQuote({
  quoteId: 'q-1', expiresAt: '2099-01-01T00:00:00.000Z', currency: 'PKR', durationLabel: '1 month', effectiveMonthly: '3000.00',
  joiningFeeIncluded: false, subtotal: '3000.00', discountTotal: '0.00', taxLine: null, total: '3000.00',
  lines: [{ type: 'MEMBERSHIP', description: 'Women Only', quantity: 1, unitAmount: '3000.00', amount: '3000.00' }],
  period: { startDate: '2026-12-16', endDate: '2027-01-16' },
})
const failure = (code: string, status = 409) => ({ response: { status, data: { success: false, error: { code, message: 'raw server text' } } } })
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>{ui}</QueryClientProvider>)
const dialog = () => wrap(<SubscribeFlowDialog open onOpenChange={() => {}} plan={plan} branch={branch} businessId="gym-1" />)

beforeEach(() => {
  push.mockReset()
  toast.mockReset()
  window.history.pushState({}, '', '/gyms/gym-1/branches/br-1')
})
afterEach(() => vi.restoreAllMocks())

describe('the three answers as a notice', () => {
  it('profile_gender_required: explanation + a primary action to the profile gender field, returning to this page', () => {
    wrap(<AccountGenderNotice code="profile_gender_required" />)
    const n = screen.getByTestId('gender-required')
    expect(n).toHaveTextContent('Set your gender to continue')
    expect(n).toHaveTextContent('This plan is for women or men only, so we need the gender saved on your account.')
    expect(n).toHaveTextContent('After you save, you come straight back here.')
    const action = screen.getByRole('link', { name: 'Set gender in my profile' })
    expect(action).toHaveAttribute('href', '/profile?tab=fitness&returnTo=%2Fgyms%2Fgym-1%2Fbranches%2Fbr-1')
    expect(n).not.toHaveTextContent('profile_gender_required')
  })

  it('plan_audience_mismatch: a clear audience message, wording per purchase / renewal / family, no raw code', () => {
    const { rerender } = wrap(<AccountGenderNotice code="plan_audience_mismatch" onChoosePlan={() => {}} />)
    expect(screen.getByTestId('plan-audience-mismatch')).toHaveTextContent('This plan is for a different audience than the gender saved on your account. Please choose another plan.')
    expect(screen.getByRole('button', { name: 'See other plans' })).toBeInTheDocument()
    rerender(<QueryClientProvider client={new QueryClient()}><AccountGenderNotice code="plan_audience_mismatch" context="renew" /></QueryClientProvider>)
    expect(screen.getByTestId('plan-audience-mismatch')).toHaveTextContent("so it can't be renewed")
    rerender(<QueryClientProvider client={new QueryClient()}><AccountGenderNotice code="plan_audience_mismatch" context="family" /></QueryClientProvider>)
    expect(screen.getByTestId('plan-audience-mismatch')).toHaveTextContent('Each person is checked against their own gender.')
    expect(screen.getByTestId('plan-audience-mismatch')).not.toHaveTextContent('plan_audience_mismatch')
  })

  it('gender_lookup_unavailable: temporary problem, with a retry', () => {
    const retry = vi.fn()
    wrap(<AccountGenderNotice code="gender_lookup_unavailable" onRetry={retry} />)
    expect(screen.getByTestId('gender-lookup-unavailable')).toHaveTextContent("We couldn't check the gender for this plan right now. This is a temporary problem — try again in a moment.")
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalled()
    expect(screen.getByTestId('gender-lookup-unavailable')).not.toHaveTextContent('gender_lookup_unavailable')
  })

  it('ErrorState turns the three codes into those notices (quotes and loads)', () => {
    const retry = vi.fn()
    const { unmount } = wrap(<ErrorState error={failure('profile_gender_required')} what="the price" onRetry={retry} compact />)
    expect(screen.getByTestId('gender-required')).toBeInTheDocument()
    unmount()
    const second = wrap(<ErrorState error={failure('plan_audience_mismatch')} what="the price" compact />)
    expect(screen.getByTestId('plan-audience-mismatch')).toBeInTheDocument()
    second.unmount()
    wrap(<ErrorState error={failure('gender_lookup_unavailable', 503)} what="the price" onRetry={retry} compact />)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalled()
    expect(genderIssueOf(new Error('x'))).toBeNull()
  })

  it('the return path is same-site only', () => {
    expect(safeReturnTo('/gyms/g/branches/b')).toBe('/gyms/g/branches/b')
    for (const bad of ['https://evil.test', '//evil.test', '/\\evil', 'javascript:alert(1)', '/auth/login', '', null, undefined]) expect(safeReturnTo(bad as any)).toBeNull()
    expect(genderProfileHref('//evil.test')).toBe('/profile?tab=fitness')
  })

  it('every message has English, Urdu and Arabic text', () => {
    for (const [key, v] of Object.entries(ACCOUNT_GENDER_COPY)) {
      expect(v.en.length, key).toBeGreaterThan(0)
      expect(v.ur.length, key).toBeGreaterThan(0)
      expect(v.ar.length, key).toBeGreaterThan(0)
    }
    expect(genderText('lookupTitle', 'ar')).not.toBe(genderText('lookupTitle', 'en'))
  })
})

describe('Confirm Subscription (purchase)', () => {
  it('a quote refused with profile_gender_required shows the explanation and the profile action; Continue stays off', async () => {
    vi.spyOn(subscriptionsApi, 'getQuote').mockRejectedValue(failure('profile_gender_required'))
    dialog()
    const panel = screen.getByRole('dialog')
    expect(await within(panel).findByTestId('gender-required')).toHaveTextContent('Set your gender to continue')
    expect(within(panel).getByRole('link', { name: 'Set gender in my profile' })).toHaveAttribute('href', expect.stringContaining('returnTo=%2Fgyms%2Fgym-1%2Fbranches%2Fbr-1'))
    expect(within(panel).getByRole('button', { name: 'Continue to payment' })).toBeDisabled()
    expect(panel).not.toHaveTextContent('profile_gender_required')
  })

  it('a quote refused with a mismatch says the plan is for a different audience', async () => {
    vi.spyOn(subscriptionsApi, 'getQuote').mockRejectedValue(failure('plan_audience_mismatch'))
    dialog()
    expect(await screen.findByTestId('plan-audience-mismatch')).toHaveTextContent('different audience')
  })

  it('checkout refused with profile_gender_required / mismatch shows the notices, not a red raw sentence', async () => {
    vi.spyOn(subscriptionsApi, 'getQuote').mockResolvedValue(quote as any)
    const create = vi.spyOn(subscriptionsApi, 'createSubscription').mockRejectedValueOnce(failure('profile_gender_required')).mockRejectedValueOnce(failure('plan_audience_mismatch'))
    dialog()
    await screen.findByTestId('quote-total')
    const go = screen.getByRole('button', { name: 'Continue to payment' })
    await waitFor(() => expect(go).toBeEnabled())
    fireEvent.click(go)
    expect(await screen.findByTestId('gender-required')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment' }))
    expect(await screen.findByTestId('plan-audience-mismatch')).toBeInTheDocument()
    expect(screen.queryByTestId('gender-required')).toBeNull()
    expect(create).toHaveBeenCalledTimes(2)
  })

  it('checkout 503 gender_lookup_unavailable: temporary-problem message, retry sends the purchase again', async () => {
    vi.spyOn(subscriptionsApi, 'getQuote').mockResolvedValue(quote as any)
    const create = vi.spyOn(subscriptionsApi, 'createSubscription')
      .mockRejectedValueOnce(failure('gender_lookup_unavailable', 503))
      .mockResolvedValueOnce({ success: true, data: { subscription: { id: 's1' }, payment: { id: 'p1', amount: '3000.00', currency: 'PKR' } } } as any)
    vi.spyOn(discoveryApi, 'getPaymentDetails').mockResolvedValue({ bankName: 'Meezan', accountTitle: 'Gym', accountNumber: '0123', iban: null, jazzCashNumber: null, easyPaisaNumber: null } as any)
    dialog()
    await screen.findByTestId('quote-total')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue to payment' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment' }))
    const n = await screen.findByTestId('gender-lookup-unavailable')
    expect(n).toHaveTextContent('temporary problem')
    fireEvent.click(within(n).getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2))
    expect(await screen.findByTestId('bank-details')).toBeInTheDocument()
  })
})

describe('renewal', () => {
  const sub = {
    id: 's1', userId: 'u', branchId: 'b', membershipPlanId: 'p', autoRenew: false, status: 'ACTIVE', startDate: '2026-12-01', endDate: '2026-12-31',
    membershipPlan: { name: 'Premium', durationType: 'MONTHLY', durationValue: 1, price: 4000, currency: 'PKR' }, branch: { branchName: 'Uptown' },
    totalDays: 30, usedDays: 10, remainingDays: 20, frozenDays: 0, canBuyAgain: true, pricingOptionId: 'o-3', membershipType: 'INDIVIDUAL',
  }
  const open = () => { wrap(<SubscriptionCard subscription={sub as never} />); fireEvent.click(screen.getByRole('button', { name: /buy again/i })); return screen.getByRole('alertdialog') }

  it('a renewal quote refused for a known mismatch says it cannot be renewed', async () => {
    vi.spyOn(subscriptionsApi, 'getRenewQuote').mockRejectedValue(failure('plan_audience_mismatch'))
    const d = open()
    expect(await within(d).findByTestId('plan-audience-mismatch')).toHaveTextContent("it can't be renewed")
    expect(within(d).queryByText(/plan_audience_mismatch/)).toBeNull()
  })

  it('a renewal quote with the gender lookup down offers a retry that asks the server again', async () => {
    const get = vi.spyOn(subscriptionsApi, 'getRenewQuote').mockRejectedValueOnce(failure('gender_lookup_unavailable', 503)).mockResolvedValueOnce(quote as any)
    const d = open()
    fireEvent.click(await within(d).findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2))
    expect(await within(d).findByTestId('quote-total')).toBeInTheDocument()
  })

  it('renewal refused after the quote (mismatch) is explained inside the dialog, which stays open', async () => {
    vi.spyOn(subscriptionsApi, 'getRenewQuote').mockResolvedValue(quote as any)
    vi.spyOn(subscriptionsApi, 'renewSubscription').mockRejectedValue(failure('plan_audience_mismatch'))
    const d = open()
    await within(d).findByTestId('quote-total')
    await waitFor(() => expect(within(d).getByRole('button', { name: 'Buy Again' })).toBeEnabled())
    fireEvent.click(within(d).getByRole('button', { name: 'Buy Again' }))
    expect(await within(d).findByTestId('plan-audience-mismatch')).toHaveTextContent("can't be renewed")
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })
})

describe('branch page note', () => {
  it('no longer says only plans for everyone are shown; it says to set the gender before buying', () => {
    wrap(<ProfileGenderNote returnTo="/gyms/gym-1/branches/br-1" />)
    const note = screen.getByTestId('profile-gender-note')
    expect(note).toHaveTextContent('Some plans here are for women or men only.')
    expect(note).not.toHaveTextContent(/everyone only|plans for everyone/i)
    expect(screen.getByRole('link', { name: 'Set your gender' })).toHaveAttribute('href', '/profile?tab=fitness&returnTo=%2Fgyms%2Fgym-1%2Fbranches%2Fbr-1')
  })
})

const SAVE = /save/i
describe('profile gender field', () => {
  const profile = (gender: string | null) => ({ success: true, data: { profile: { id: 'u1', fullName: 'Sam Traveller', email: 's@example.com', phone: '', isVerified: true, createdAt: '2026-01-01', profile: { gender } } } }) as any

  it('unset: empty with "Select gender" (no default Male), helper text about the account and the log', async () => {
    window.history.pushState({}, '', '/profile?tab=fitness')
    vi.spyOn(meApi, 'getProfile').mockResolvedValue(profile(null))
    wrap(<ProfilePage />)
    const trigger = await screen.findByRole('combobox', { name: 'Gender' })
    expect(trigger).toHaveTextContent('Select gender')
    expect(trigger).not.toHaveTextContent('Male')
    expect(screen.getByTestId('gender-helper')).toHaveTextContent('saved on your account and is used to check plan eligibility at all gyms. Changes are logged.')
  })

  it('arriving from a plan: says you come back; saving shows the confirmation and returns to the plan', async () => {
    window.history.pushState({}, '', '/profile?tab=fitness&returnTo=%2Fgyms%2Fgym-1%2Fbranches%2Fbr-1')
    // The picker itself is Radix (jsdom cannot open it); the account already holds the chosen value when the form is saved.
    vi.spyOn(meApi, 'getProfile').mockResolvedValue(profile('FEMALE'))
    const save = vi.spyOn(meApi, 'updateProfile').mockResolvedValue(profile('FEMALE'))
    wrap(<ProfilePage />)
    expect(await screen.findByTestId('gender-return-banner')).toHaveTextContent('we take you back to the plan you were buying')
    await screen.findByRole('combobox', { name: 'Gender' })
    fireEvent.click(screen.getByRole('button', { name: SAVE }))
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ gender: 'FEMALE' })))
    await waitFor(() => expect(push).toHaveBeenCalledWith('/gyms/gym-1/branches/br-1'))
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Gender saved on your account', description: 'It now applies at every gym. The change is logged.' }))
    expect(await screen.findByTestId('gender-saved')).toHaveTextContent('Back to your plan')
  })

  it('an unsafe returnTo is ignored: saving stays on the profile', async () => {
    window.history.pushState({}, '', '/profile?tab=fitness&returnTo=https%3A%2F%2Fevil.test')
    vi.spyOn(meApi, 'getProfile').mockResolvedValue(profile('MALE'))
    vi.spyOn(meApi, 'updateProfile').mockResolvedValue(profile('MALE'))
    wrap(<ProfilePage />)
    await screen.findByRole('combobox', { name: 'Gender' })
    expect(screen.queryByTestId('gender-return-banner')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: SAVE }))
    await screen.findByTestId('gender-saved')
    expect(push).not.toHaveBeenCalled()
  })
})

describe('family', () => {
  it('says each person\'s own gender is used and nothing is prefilled from the payer', () => {
    wrap(<FamilyBuilder familyId="f1" pricingOptionId="o1" capacity={3} currency="PKR" businessId="gym-1" serverMembers={[]} onRosterChanged={() => {}} />)
    expect(screen.getByTestId('family-own-gender')).toHaveTextContent("Each person's own gender is used for plan eligibility. Your gender is never used for someone else, and nothing is filled in from your profile.")
    expect(screen.queryByLabelText(/gender/i)).toBeNull()
  })
})
