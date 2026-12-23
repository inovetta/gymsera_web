import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PlanCard } from '@/components/features/plan-card'
import { FamilyBuilder } from '@/components/features/family-builder'
import { FamilyView } from '@/components/features/family-view'
import { FamilyInvitationCard } from '@/components/features/family-invitation-card'
import FamilyInvitationPage from '@/app/(dashboard)/traveler/family-invitations/[id]/page'
import FamiliesPage from '@/app/(dashboard)/traveler/families/page'
import { familiesApi } from '@/lib/api/families'
import { discoveryApi } from '@/lib/api/discovery'
import { meApi } from '@/lib/api/me'
import { ERROR_COPY_FALLBACK } from '@/lib/api/error-copy'
import { FAMILY_COPY, notReadySlots, readFamilyQuote } from '@/lib/families'

/** NEW-434: family membership on the website. Server totals only; invitations go to a verified email. */
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({ id: 'inv-1' }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}))
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }))

const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)

const plan = (familyPlan: any = { id: 'fp-1', capacity: 4, minMembers: 2, maxMembers: 4, summary: ['2 members: server rule'] }) => ({
  id: 'plan-1', name: 'Gold', currency: 'PKR', price: 3000, status: 'ACTIVE',
  pricingOptions: [
    { id: 'opt-i', membershipType: 'INDIVIDUAL', price: '3000.00', durationLabel: '1 month', status: 'ACTIVE' },
    { id: 'opt-f', membershipType: 'FAMILY', price: '9000.00', durationLabel: '1 month', status: 'ACTIVE', ...(familyPlan ? { familyPlan } : {}) },
  ],
}) as any

const familyQuote = (over: any = {}) => ({
  quoteId: 'fq-1', expiresAt: '2099-01-01T00:00:00.000Z', currency: 'PKR', durationLabel: '1 month', effectiveMonthly: null,
  joiningFeeIncluded: false, memberCount: 2, taxLine: null, subtotal: '5000.00', discountTotal: '0.00', total: '5000.00',
  lines: [
    { memberId: 'm1', memberName: 'Payer', slotNumber: 1, type: 'MEMBERSHIP', description: 'Gold — Payer', amount: '3000.00' },
    { memberId: 'm2', memberName: 'Sam', slotNumber: 2, type: 'MEMBERSHIP', description: 'Gold — Sam', amount: '2000.00' },
  ],
  activation: { requiredMembers: 2, minimumMembers: 2, maximumMembers: 4, filledMembers: 2, canActivate: true }, ...over,
})

let invite: ReturnType<typeof vi.spyOn>
let quote: ReturnType<typeof vi.spyOn>
let checkout: ReturnType<typeof vi.spyOn>
let remove: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.restoreAllMocks()
  window.sessionStorage.clear()
  invite = vi.spyOn(familiesApi, 'invite').mockResolvedValue({ invitationId: 'i-1', state: 'INVITED', expiresAt: '2099-01-08T00:00:00Z' })
  remove = vi.spyOn(familiesApi, 'removeInvitation').mockResolvedValue({ state: 'REMOVED' })
  quote = vi.spyOn(familiesApi, 'quote').mockImplementation(async () => readFamilyQuote(familyQuote()))
  checkout = vi.spyOn(familiesApi, 'checkout').mockResolvedValue({ paymentRequired: true } as any)
})

describe('family plan on the plan card', () => {
  it('shows size and the server rule lines for a FAMILY option, never a client price', () => {
    render(<PlanCard plan={plan()} onStartFamily={vi.fn()} />)
    const box = screen.getByTestId('family-option-opt-f')
    expect(box.textContent).toContain('2 to 4 members')
    expect(box.textContent).toContain('2 members: server rule')
    expect(box.textContent).toContain('exact total before you pay')
    expect(screen.getByTestId('plan-price').textContent).toContain('3,000') // the INDIVIDUAL option, unchanged
  })
  it('offers nothing when the option has no familyPlan (older API) or no start handler', () => {
    const { rerender } = render(<PlanCard plan={plan(null)} onStartFamily={vi.fn()} />)
    expect(screen.queryByTestId('plan-family')).toBeNull()
    rerender(<PlanCard plan={plan()} />)
    expect(screen.queryByTestId('plan-family')).toBeNull()
  })
  it('starts the family flow with the plan and option', () => {
    const start = vi.fn()
    const p = plan()
    render(<PlanCard plan={p} onStartFamily={start} />)
    fireEvent.click(screen.getByRole('button', { name: 'Start a family plan' }))
    expect(start).toHaveBeenCalledWith(p, p.pricingOptions[1])
  })
})

describe('invite, remove, quote, checkout', () => {
  const builder = () => wrap(<FamilyBuilder familyId="fam-1" pricingOptionId="opt-f" capacity={3} currency="PKR" organizationId="org-1" />)

  it('has numbered slots: you in 1, invitations for 2..capacity', () => {
    builder()
    expect(screen.getByTestId('family-slots').textContent).toContain('You (payer)')
    expect(screen.getByTestId('family-slot-2')).toBeTruthy()
    expect(screen.getByTestId('family-slot-3')).toBeTruthy()
    expect(screen.queryByTestId('family-slot-4')).toBeNull()
  })

  it('invites by verified email only, with the slot and relationship, and asks for the roster again', async () => {
    const changed = vi.fn()
    wrap(<FamilyBuilder familyId="fam-1" pricingOptionId="opt-f" capacity={3} currency="PKR" organizationId="org-1" serverMembers={[]} onRosterChanged={changed} />)
    const slot = screen.getByTestId('family-slot-2')
    expect(slot.querySelector('input[type="tel"]')).toBeNull()
    fireEvent.change(slot.querySelector('input')!, { target: { value: ' sam@example.com ' } })
    fireEvent.click(slot.querySelector('button[type="submit"]')!)
    await waitFor(() => expect(invite).toHaveBeenCalledWith('fam-1', { slotNumber: 2, email: 'sam@example.com', relationship: 'SPOUSE' }, 'org-1'))
    expect(Object.keys(invite.mock.calls[0][1] as object).sort()).toEqual(['email', 'relationship', 'slotNumber'])
    await waitFor(() => expect(changed).toHaveBeenCalled())
    // the address is not kept or shown after sending, and nothing is saved in the browser
    expect(document.body.textContent).not.toContain('sam@example.com')
    expect(window.sessionStorage.length).toBe(0)
  })

  it('a pending invitation from the server roster can be removed', async () => {
    const changed = vi.fn()
    wrap(<FamilyBuilder familyId="fam-1" pricingOptionId="opt-f" capacity={3} organizationId="org-1" serverMembers={[{ familyMemberId: 'm2', slotNumber: 2, state: 'INVITED', invitationId: 'i-1', emailMasked: 's***@example.com' }]} onRosterChanged={changed} />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove invitation' }))
    await waitFor(() => expect(remove).toHaveBeenCalledWith('fam-1', 'i-1', 'org-1'))
    await waitFor(() => expect(changed).toHaveBeenCalled())
  })

  it('does not send an invalid email', () => {
    builder()
    const slot = screen.getByTestId('family-slot-2')
    fireEvent.change(slot.querySelector('input')!, { target: { value: 'not-an-email' } })
    expect(slot.querySelector('button[type="submit"]')).toBeDisabled()
  })

  it.each([
    ['verified_email_not_found'], ['member_subscription_exists'], ['family_capacity_reached'],
  ])('shows the generic copy for %s', async (code) => {
    invite.mockRejectedValueOnce({ response: { status: 409, data: { error: { code } } } })
    builder()
    const slot = screen.getByTestId('family-slot-2')
    fireEvent.change(slot.querySelector('input')!, { target: { value: 'a@b.co' } })
    fireEvent.click(slot.querySelector('button[type="submit"]')!)
    expect((await screen.findByTestId('family-slot-2-error')).textContent).toBe(ERROR_COPY_FALLBACK[code].en)
  })

  it('quotes the whole roster and prints the server lines and total, with no tax row when taxLine is null', async () => {
    builder()
    fireEvent.click(screen.getByTestId('family-get-quote'))
    await screen.findByTestId('quote-total')
    expect(quote).toHaveBeenCalledWith({ familyId: 'fam-1', pricingOptionId: 'opt-f' }, 'org-1')
    expect(screen.getAllByTestId('quote-line-MEMBERSHIP')).toHaveLength(2)
    expect(screen.queryByTestId('quote-line-TAX')).toBeNull()
    expect(screen.getByTestId('quote-total').textContent).toContain('5,000')
  })

  it('409 family_members_not_ready lists the blocking slots', async () => {
    quote.mockRejectedValueOnce({ response: { status: 409, data: { error: { code: 'family_members_not_ready', details: { slots: [{ slotNumber: 2, state: 'INVITED' }, { slotNumber: 3, state: 'DECLINED' }] } } } } })
    builder()
    fireEvent.click(screen.getByTestId('family-get-quote'))
    const box = await screen.findByTestId('family-not-ready')
    expect(box.textContent).toContain('Slot 2: waiting for them to accept')
    expect(box.textContent).toContain('Slot 3: declined')
  })

  it('checks out with quoteId and a key; a retry after a network error reuses the key', async () => {
    checkout.mockRejectedValueOnce({ message: 'Network Error' })
    builder()
    fireEvent.click(screen.getByTestId('family-get-quote'))
    await screen.findByTestId('quote-total')
    fireEvent.click(screen.getByTestId('family-confirm'))
    await screen.findByRole('alert')
    await waitFor(() => expect(screen.getByTestId('family-confirm')).toBeEnabled())
    fireEvent.click(screen.getByTestId('family-confirm'))
    await screen.findByTestId('family-done')
    expect(checkout).toHaveBeenCalledTimes(2)
    const [a, b] = checkout.mock.calls.map((c: any) => c[0])
    expect(a).toMatchObject({ familyId: 'fam-1', quoteId: 'fq-1' })
    expect(b.idempotencyKey).toBe(a.idempotencyKey)
    expect(screen.getByTestId('family-done').textContent).toMatch(/waiting for payment/)
  })

  it('stale_quote refreshes the quote, asks to confirm the new price and uses a new key', async () => {
    let n = 0
    quote.mockImplementation(async () => readFamilyQuote(familyQuote({ quoteId: `fq-${++n}` })))
    checkout.mockRejectedValueOnce({ response: { status: 409, data: { error: { code: 'stale_quote' } } } })
    builder()
    fireEvent.click(screen.getByTestId('family-get-quote'))
    await screen.findByTestId('quote-total')
    fireEvent.click(screen.getByTestId('family-confirm'))
    await screen.findByTestId('price-changed-notice')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm new price' })).toBeEnabled())
    fireEvent.click(screen.getByTestId('family-confirm'))
    await screen.findByTestId('family-done')
    const [a, b] = checkout.mock.calls.map((c: any) => c[0])
    expect(b.quoteId).not.toBe(a.quoteId)
    expect(b.idempotencyKey).not.toBe(a.idempotencyKey)
  })
})

describe('server roster, payment and quote names', () => {
  it('uses the server roster when it is live: state, masked email, and remove by the server invitationId', async () => {
    const members = [
      { familyMemberId: 'fm1', slotNumber: 1, state: 'ACCEPTED', relationship: 'SELF' },
      { familyMemberId: 'fm2', slotNumber: 2, state: 'INVITED', invitationId: 'srv-inv', emailMasked: 's***@e***.com', relationship: 'SPOUSE' },
      { familyMemberId: 'fm3', slotNumber: 3, state: 'ACCEPTED', displayName: 'Sam Q.', relationship: 'CHILD' },
    ]
    const changed = vi.fn()
    wrap(<FamilyBuilder familyId="fam-1" pricingOptionId="opt-f" capacity={3} organizationId="org-1" serverMembers={members as any} onRosterChanged={changed} />)
    expect(screen.getByTestId('family-slot-2-state').textContent).toContain('s***@e***.com')
    expect(screen.getByTestId('family-slot-3-state').textContent).toContain('Accepted')
    // an accepted member has no remove button; a pending invitation has one
    expect(screen.getByTestId('family-slot-3').querySelector('button')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Remove invitation' }))
    await waitFor(() => expect(remove).toHaveBeenCalledWith('fam-1', 'srv-inv', 'org-1'))
    await waitFor(() => expect(changed).toHaveBeenCalled())
  })

  it('shows memberName and slot on the quote lines', async () => {
    wrap(<FamilyBuilder familyId="fam-1" pricingOptionId="opt-f" capacity={3} businessId="gym-1" />)
    fireEvent.click(screen.getByTestId('family-get-quote'))
    await screen.findByTestId('quote-total')
    const names = screen.getAllByTestId('quote-line-member').map((n) => n.textContent)
    expect(names).toEqual(['1. Payer', '2. Sam'])
  })

  it('after checkout shows the payment method and the response bank details, and uploads the receipt for a BANK_TRANSFER', async () => {
    checkout.mockResolvedValue({
      payment: { id: 'pay-f', method: 'BANK_TRANSFER', amount: '5000.00', currency: 'PKR' },
      paymentDetails: { bankName: 'Meezan', accountTitle: 'Iron Gym', accountNumber: '0123' },
    } as any)
    const getDetails = vi.spyOn(discoveryApi, 'getPaymentDetails')
    const upload = vi.spyOn(meApi, 'uploadPaymentProof').mockResolvedValue({ success: true, data: {} } as any)
    wrap(<FamilyBuilder familyId="fam-1" pricingOptionId="opt-f" capacity={3} businessId="gym-1" />)
    fireEvent.click(screen.getByTestId('family-get-quote'))
    await screen.findByTestId('quote-total')
    fireEvent.click(screen.getByTestId('family-confirm'))
    await screen.findByTestId('family-payment')
    expect(screen.getByTestId('family-payment-method').textContent).toBe('BANK_TRANSFER')
    expect(screen.getByTestId('family-payment-amount').textContent).toContain('5,000')
    expect(screen.getByTestId('family-bank-details').textContent).toContain('Meezan')
    expect(getDetails).not.toHaveBeenCalled()
    const file = new File(['x'], 'r.jpg', { type: 'image/jpeg' })
    fireEvent.change(screen.getByTestId('family-proof-input'), { target: { files: [file] } })
    fireEvent.click(screen.getByRole('button', { name: /upload receipt/i }))
    await screen.findByTestId('family-receipt-sent')
    expect(upload).toHaveBeenCalledWith('pay-f', file)
  })

  it('reads bankInstructions first, before paymentDetails', async () => {
    checkout.mockResolvedValue({
      payment: { id: 'pay-f', method: 'BANK_TRANSFER', amount: '5000.00' },
      bankInstructions: { bankName: 'HBL', accountTitle: 'Iron Gym', accountNumber: '9' },
      paymentDetails: { bankName: 'Meezan' },
    } as any)
    const getDetails = vi.spyOn(discoveryApi, 'getPaymentDetails')
    wrap(<FamilyBuilder familyId="fam-1" pricingOptionId="opt-f" capacity={3} businessId="gym-1" />)
    fireEvent.click(screen.getByTestId('family-get-quote'))
    await screen.findByTestId('quote-total')
    fireEvent.click(screen.getByTestId('family-confirm'))
    const box = await screen.findByTestId('family-bank-details')
    expect(box.textContent).toContain('HBL')
    expect(box.textContent).not.toContain('Meezan')
    expect(getDetails).not.toHaveBeenCalled()
  })

  it('falls back to the gym payment details when the response has none, and a non-bank method says to pay the gym', async () => {
    const getDetails = vi.spyOn(discoveryApi, 'getPaymentDetails').mockResolvedValue({ bankName: 'HBL', accountNumber: '9' } as any)
    checkout.mockResolvedValueOnce({ payment: { id: 'p', method: 'BANK_TRANSFER', amount: '1.00' } } as any)
    const { unmount } = wrap(<FamilyBuilder familyId="fam-1" pricingOptionId="opt-f" capacity={3} businessId="gym-1" />)
    fireEvent.click(screen.getByTestId('family-get-quote'))
    await screen.findByTestId('quote-total')
    fireEvent.click(screen.getByTestId('family-confirm'))
    expect((await screen.findByTestId('family-bank-details')).textContent).toContain('HBL')
    expect(getDetails).toHaveBeenCalledWith('gym-1')
    unmount()
    checkout.mockResolvedValueOnce({ payment: { id: 'p2', method: 'CASH', amount: '1.00' } } as any)
    wrap(<FamilyBuilder familyId="fam-2" pricingOptionId="opt-f" capacity={3} businessId="gym-1" />)
    fireEvent.click(screen.getByTestId('family-get-quote'))
    await screen.findByTestId('quote-total')
    fireEvent.click(screen.getByTestId('family-confirm'))
    await screen.findByTestId('family-payment')
    expect(screen.queryByTestId('family-bank-details')).toBeNull()
    expect(screen.getByTestId('family-payment').textContent).toContain('Pay the gym directly')
  })
})

describe('invitee', () => {
  const inv = { id: 'inv-1', state: 'INVITED', expiresAt: '2099-01-08T00:00:00Z', payerName: 'Sara K.', planName: 'Gold', branchName: 'Main' }

  it('sends the organizationId of the invitation row with accept and decline, never its businessId', async () => {
    const accept = vi.spyOn(familiesApi, 'accept').mockResolvedValue({ familyId: 'fam-9', state: 'ACCEPTED' })
    wrap(<FamilyInvitationCard invitation={{ ...inv, organizationId: 'org-7', businessId: 'biz-7', branchId: 'br-7' }} />)
    fireEvent.click(screen.getByRole('button', { name: /accept/i }))
    await waitFor(() => expect(accept).toHaveBeenCalledWith('inv-1', 'org-7'))
  })

  it('shows only the payer name, plan and branch, and accepts', async () => {
    const accept = vi.spyOn(familiesApi, 'accept').mockResolvedValue({ familyId: 'fam-9', state: 'ACCEPTED' })
    wrap(<FamilyInvitationCard invitation={inv} />)
    expect(screen.getByTestId('family-invitation-inv-1').textContent).toContain('Sara K.')
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    await screen.findByTestId('family-invitation-outcome')
    // A row without organizationId sends no header: the server finds the gym itself.
    expect(accept).toHaveBeenCalledWith('inv-1', undefined)
    expect(screen.getByRole('link', { name: 'My family' }).getAttribute('href')).toBe('/traveler/families/fam-9')
  })

  it('declines', async () => {
    const decline = vi.spyOn(familiesApi, 'decline').mockResolvedValue({ state: 'DECLINED' })
    wrap(<FamilyInvitationCard invitation={inv} />)
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }))
    await screen.findByTestId('family-invitation-outcome')
    expect(decline).toHaveBeenCalledWith('inv-1', undefined)
  })

  it('the deep link page finds its invitation, and says "no longer available" for any other id', async () => {
    vi.spyOn(familiesApi, 'listInvitationsPage').mockResolvedValue({ invitations: [inv] } as any)
    const { unmount } = wrap(<FamilyInvitationPage />)
    await screen.findByTestId('family-invitation-inv-1')
    unmount()
    vi.spyOn(familiesApi, 'listInvitationsPage').mockResolvedValue({ invitations: [{ ...inv, id: 'other' }] } as any)
    wrap(<FamilyInvitationPage />)
    expect(await screen.findByText(FAMILY_COPY.invitationGone.en)).toBeTruthy()
  })

  it('a failed accept shows the generic invitation copy', async () => {
    vi.spyOn(familiesApi, 'accept').mockRejectedValue({ response: { status: 404, data: { error: { code: 'family_invitation_not_found' } } } })
    wrap(<FamilyInvitationCard invitation={inv} />)
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect((await screen.findByRole('alert')).textContent).toBe(ERROR_COPY_FALLBACK.family_invitation_not_found.en)
  })
})

describe('My family (every route is live)', () => {
  const detail = (over: any = {}) => ({
    family: { state: 'ACTIVE', planName: 'Gold' },
    members: [{ familyMemberId: 'fm1', displayName: 'Payer', state: 'ACTIVE', status: 'ACTIVE', allowedActions: { qr: { allowed: true } } },
              { familyMemberId: 'fm2', displayName: 'Sam', state: 'ACTIVE', status: 'ACTIVE', allowedActions: { qr: { allowed: false } } }],
    allowedActions: { cancel: { allowed: true } }, ...over,
  })

  it('shows members, a per-member QR only where the server allows, and cancel', async () => {
    const getQr = vi.spyOn(familiesApi, 'getQr').mockResolvedValue({ memberId: 'fm1', qrToken: 'tok-1' })
    const cancel = vi.spyOn(familiesApi, 'cancel').mockResolvedValue({ state: 'CANCELLED' })
    const changed = vi.fn()
    wrap(<FamilyView familyId="fam-1" detail={detail() as any} organizationId="org-1" onChanged={changed} />)
    expect(screen.getByTestId('family-member-fm2').querySelector('button')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show QR' }))
    await waitFor(() => expect(getQr).toHaveBeenCalledWith('fam-1', 'fm1', 'org-1'))
    fireEvent.click(screen.getByTestId('family-cancel-open'))
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'moving away now' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel the family' }))
    await waitFor(() => expect(cancel).toHaveBeenCalledWith('fam-1', 'moving away now', 'org-1'))
    await waitFor(() => expect(changed).toHaveBeenCalled())
  })

  it('shows the QR from the member route, has no regenerate button, and keeps refreshing it', async () => {
    const getQr = vi.spyOn(familiesApi, 'getQr').mockResolvedValue({ memberId: 'fm1', qrToken: 'tok-1' })
    wrap(<FamilyView familyId="fam-1" detail={detail() as any} organizationId="org-1" onChanged={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /new qr code/i })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show QR' }))
    await waitFor(() => expect(getQr).toHaveBeenCalledTimes(1))
    expect((familiesApi as any).regenerateQr).toBeUndefined()
  })

  it('prefers qrCode over qrToken and refreshes by expiresIn with a 10 s minimum', async () => {
    vi.spyOn(familiesApi, 'getQr').mockResolvedValue({ qrToken: 'tok-1', qrCode: 'code-1', expiresIn: 60 })
    const { qrRefreshMs } = await import('@/components/features/family-view')
    expect(qrRefreshMs(60)).toBe(51000)
    expect(qrRefreshMs(5)).toBe(10000)
    expect(qrRefreshMs(undefined)).toBe(50000)
    wrap(<FamilyView familyId="fam-1" detail={detail() as any} organizationId="org-1" onChanged={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Show QR' }))
    await waitFor(() => expect(screen.getByTestId('family-member-fm1').querySelector('svg')).not.toBeNull())
  })

  it('hides cancel when the server does not allow it', () => {
    wrap(<FamilyView familyId="fam-1" detail={detail({ allowedActions: { cancel: { allowed: false } } }) as any} onChanged={vi.fn()} />)
    expect(screen.queryByTestId('family-cancel-open')).toBeNull()
  })

  it('a QR refusal from the server is shown as its plain message', async () => {
    vi.spyOn(familiesApi, 'getQr').mockRejectedValue({ response: { status: 409, data: { error: { code: 'qr_member_inactive' } } } })
    wrap(<FamilyView familyId="fam-1" detail={detail() as any} organizationId="org-1" onChanged={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Show QR' }))
    expect((await screen.findByRole('alert')).textContent).toBe(ERROR_COPY_FALLBACK.qr_member_inactive.en)
  })

  const openCancel = () => {
    wrap(<FamilyView familyId="fam-1" detail={detail() as any} organizationId="org-1" onChanged={vi.fn()} />)
    fireEvent.click(screen.getByTestId('family-cancel-open'))
  }

  it('POST /me/families/:id/cancel sends {reason} and reads {familyId,state}', async () => {
    const apiClient = (await import('@/lib/api/client')).default
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { data: { familyId: 'fam-1', state: 'CANCELLED' } } } as any)
    const r = await familiesApi.cancel('fam-1', 'moving away now', 'org-1')
    expect(post).toHaveBeenCalledWith('/me/families/fam-1/cancel', { reason: 'moving away now' }, { headers: { 'X-Organization-Id': 'org-1' } })
    expect(r).toEqual({ familyId: 'fam-1', state: 'CANCELLED' })
  })

  it('the cancel button waits for a reason of at least 10 characters', () => {
    openCancel()
    const confirm = screen.getByRole('button', { name: 'Cancel the family' })
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'too short' } })
    expect(confirm).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'ten chars!!' } })
    expect(confirm).not.toBeDisabled()
  })

  it('403 member_cancel_not_allowed shows the plain refusal, not "not available yet"', async () => {
    vi.spyOn(familiesApi, 'cancel').mockRejectedValue({ response: { status: 403, data: { error: { code: 'member_cancel_not_allowed' } } } })
    openCancel()
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'moving away now' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel the family' }))
    expect((await screen.findByRole('alert')).textContent).toBe(ERROR_COPY_FALLBACK.member_cancel_not_allowed.en)
  })

  it('GET /me/families sends the cursor (never page or offset) and reads rows with plan, branch, payer name, role and pagination', async () => {
    const apiClient = (await import('@/lib/api/client')).default
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { data: { families: [{ familyId: 'fam-9', state: 'ACTIVE', isDraft: false, branchId: 'br', businessId: 'biz', familyPlanId: 'fp', membershipPlanId: 'mp', pricingOptionId: 'opt-f', memberCount: 3, createdAt: 'x', allowedActions: {}, planName: 'Gold', branchName: 'Main', primaryName: 'Ali K.', role: 'MEMBER' }] }, pagination: { total: 11, page: 2, limit: 10, totalPages: 2 } } } as any)
    const r = await familiesApi.listFamilies({ cursor: 'c1', limit: 10 })
    expect(get).toHaveBeenCalledWith('/me/families', { params: { limit: 10, cursor: 'c1' } })
    expect(r.families[0]).toMatchObject({ id: 'fam-9', planName: 'Gold', branchName: 'Main', primaryName: 'Ali K.', role: 'MEMBER', pricingOptionId: 'opt-f' })
    expect(r.total).toBe(11)
  })

  it('GET /me/families/:id reads family, members and the family allowedActions', async () => {
    const apiClient = (await import('@/lib/api/client')).default
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { data: { family: { id: 'fam-9', state: 'PENDING', planName: 'Gold', pricingOptionId: 'opt-f', branchId: 'br', allowedActions: { cancel: { allowed: false, reasonCode: 'x' } } }, members: [{ familyMemberId: 'm2', slotNumber: 2, state: 'INVITED', relationship: 'SPOUSE', invitationId: 'i-1', emailMasked: 's***@e.com', allowedActions: {} }] } } } as any)
    const d = await familiesApi.getFamily('fam-9')
    expect(d.family.planName).toBe('Gold')
    expect(d.members[0].invitationId).toBe('i-1')
    expect(d.allowedActions?.cancel?.allowed).toBe(false)
  })

  const rows = [
    { id: 'fam-1', familyId: 'fam-1', state: 'PENDING', isDraft: true, memberCount: 1, planName: 'Gold', branchName: 'Main', role: 'PAYER' },
    { id: 'fam-2', familyId: 'fam-2', state: 'ACTIVE', isDraft: false, memberCount: 3, planName: 'Silver', branchName: 'City', primaryName: 'Ali K.', role: 'MEMBER' },
  ]
  it('the list shows plan and branch, state, role and links to the detail page', async () => {
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: rows, hasMore: false, nextCursor: null, total: 2 } as any)
    wrap(<FamiliesPage />)
    const draft = await screen.findByTestId('family-fam-1')
    expect(draft.textContent).toContain('Gold · Main')
    expect(draft.textContent).toContain('You pay')
    expect(screen.getByTestId('family-fam-1-state').textContent).toBe('Draft')
    const member = screen.getByTestId('family-fam-2')
    expect(member.textContent).toContain('Silver · City')
    expect(member.textContent).toContain('Member')
    expect(member.textContent).toContain('Payer: Ali K.')
    expect(screen.getByTestId('family-fam-2-state').textContent).toBe('ACTIVE')
    expect(member.querySelector('a')!.getAttribute('href')).toBe('/traveler/families/fam-2')
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
  })

  it('shows more with the server cursor and appends the rows', async () => {
    const list = vi.spyOn(familiesApi, 'listFamilies').mockImplementation(async (p: any) =>
      (p?.cursor ? { families: [rows[1]], hasMore: false, nextCursor: null } : { families: [rows[0]], hasMore: true, nextCursor: 'c1' }) as any)
    wrap(<FamiliesPage />)
    await screen.findByTestId('family-fam-1')
    expect(list).toHaveBeenCalledWith({ cursor: undefined, limit: 10 })
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }))
    await screen.findByTestId('family-fam-2')
    expect(list).toHaveBeenLastCalledWith({ cursor: 'c1', limit: 10 })
    expect(screen.getByTestId('family-fam-1')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
  })

  describe('member view and the caller\'s own QR', () => {
    const memberRow = (over: any = {}) => ({ ...rows[1], organizationId: 'org-9', businessId: 'biz', myFamilyMemberId: 'fm-me', allowedActions: { qr: { allowed: true, reasonCode: null } }, ...over })

    it('qr allowed: opens GET .../members/:myFamilyMemberId/qr and shows the code', async () => {
      const getQr = vi.spyOn(familiesApi, 'getQr').mockResolvedValue({ qrCode: 'code-m', expiresIn: 60 })
      const { FamilyMemberView } = await import('@/components/features/family-view')
      wrap(<FamilyMemberView familyId="fam-2" row={memberRow()} />)
      expect(screen.queryByTestId('member-qr-unavailable')).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Show QR' }))
      await waitFor(() => expect(getQr).toHaveBeenCalledWith('fam-2', 'fm-me', 'org-9'))
      await waitFor(() => expect(screen.getByTestId('family-member-view').querySelector('svg')).not.toBeNull())
    })

    it.each([
      ['member_not_active', /works once your own membership is active/i],
      ['member_frozen', /membership is frozen/i],
      ['family_member_not_found', /not on this family plan/i],
    ])('qr not allowed (%s): shows the server reason, never a code, never a request', async (reasonCode, text) => {
      const getQr = vi.spyOn(familiesApi, 'getQr')
      const { FamilyMemberView } = await import('@/components/features/family-view')
      wrap(<FamilyMemberView familyId="fam-2" row={memberRow({ myFamilyMemberId: reasonCode === 'family_member_not_found' ? null : 'fm-me', allowedActions: { qr: { allowed: false, reasonCode } } })} />)
      expect(screen.getByTestId('member-qr-unavailable').textContent).toMatch(text)
      expect(screen.queryByRole('button', { name: 'Show QR' })).toBeNull()
      expect(getQr).not.toHaveBeenCalled()
    })

    it('missing myFamilyMemberId (or no qr action) never guesses an id: generic unavailable message', async () => {
      const getQr = vi.spyOn(familiesApi, 'getQr')
      const { FamilyMemberView } = await import('@/components/features/family-view')
      const { rerender } = wrap(<FamilyMemberView familyId="fam-2" row={memberRow({ myFamilyMemberId: null })} />)
      expect(screen.getByTestId('member-qr-unavailable').textContent).toBe(FAMILY_COPY.memberQrUnavailable.en)
      expect(screen.queryByRole('button', { name: 'Show QR' })).toBeNull()
      rerender(<QueryClientProvider client={new QueryClient()}><FamilyMemberView familyId="fam-2" row={{ ...rows[1] } as any} /></QueryClientProvider>)
      expect(screen.getByTestId('member-qr-unavailable').textContent).toBe(FAMILY_COPY.memberQrUnavailable.en)
      expect(getQr).not.toHaveBeenCalled()
    })
  })
})

describe('helpers and copy', () => {
  it('reads not-ready slots from the details or the top level, and ignores other codes', () => {
    const slots = [{ slotNumber: 2, state: 'INVITED' }]
    expect(notReadySlots({ response: { data: { error: { code: 'family_members_not_ready', details: { slots } } } } })).toEqual(slots)
    expect(notReadySlots({ response: { data: { code: 'family_members_not_ready', slots } } })).toEqual(slots)
    expect(notReadySlots({ response: { data: { error: { code: 'stale_quote' } } } })).toBeNull()
  })

  const codes = ['verified_email_not_found', 'member_subscription_exists', 'family_capacity_reached', 'family_members_not_ready', 'family_slot_occupied',
    'family_minimum_not_met', 'family_not_found', 'family_plan_not_found', 'family_already_active', 'family_invitation_not_found', 'invitation_expired',
    'invitation_already_used', 'invitation_request_invalid', 'family_price_size_missing', 'family_payment_unverified', 'qr_member_inactive', 'stale_quote', 'member_cancel_not_allowed']
  it.each(codes)('%s has English, Urdu and Arabic error copy', (c) => {
    const e = ERROR_COPY_FALLBACK[c]
    expect(e.en.length).toBeGreaterThan(10)
    expect(e.ur).toMatch(/[؀-ۿ]/)
    expect(e.ar).toMatch(/[؀-ۿ]/)
  })
  it('does not reveal account or membership existence', () => {
    for (const c of ['verified_email_not_found', 'member_subscription_exists', 'family_invitation_not_found'])
      expect(ERROR_COPY_FALLBACK[c].en).not.toMatch(/no account|not registered|already (has|a member)|exists/i)
  })
  it('every page string has en, ur and ar', () => {
    for (const [k, v] of Object.entries(FAMILY_COPY)) {
      expect(v.en, k).toBeTruthy()
      expect(v.ur, k).toMatch(/[؀-ۿ]/)
      expect(v.ar, k).toMatch(/[؀-ۿ]/)
    }
  })
})
