import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import FamilyDetailPage from '@/app/(dashboard)/traveler/families/[id]/page'
import FamiliesPage from '@/app/(dashboard)/traveler/families/page'
import FamilyInvitationsPage from '@/app/(dashboard)/traveler/family-invitations/page'
import { FamilyView } from '@/components/features/family-view'
import { familiesApi } from '@/lib/api/families'
import { resolveApiError } from '@/lib/api/error-copy'
import { FAMILY_COPY } from '@/lib/families'

/** Server 338c6111: a non-payer gets only their own roster row; people who left get 404; lists carry partial and skipped counts. */
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({ id: 'fam-1' }),
  useSearchParams: () => new URLSearchParams(''),
  usePathname: () => '/',
}))
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }))
vi.mock('@/lib/api/discovery', () => ({ discoveryApi: { getBusiness: vi.fn(), getPaymentDetails: vi.fn() } }))

const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)

const apiError = (status: number, code: string, message = 'raw server text') => ({ response: { status, data: { success: false, message, error: { code, message } } } })

// What the server now sends a member: no primarySubscriptionId, paymentId, invoiceId; one roster row with no names, emails or ids besides their own.
const memberDetail = (state = 'ACTIVE') => ({
  family: { id: 'fam-1', state, planName: 'Gold', primaryName: 'Sara K.', memberCount: 3, role: 'MEMBER', organizationId: 'org-1', businessId: 'biz-1', branchId: 'br-1',
    allowedActions: { quote: { allowed: false, reasonCode: 'member_not_owned' }, cancel: { allowed: false, reasonCode: 'member_not_owned' }, renew: { allowed: false, reasonCode: 'member_not_owned' } } },
  members: [{ familyMemberId: 'fm-me', slotNumber: 2, state: 'ACTIVE', relationship: 'SPOUSE', allowedActions: { invite: { allowed: false }, remove: { allowed: false } } }],
})
const memberRow = (over: any = {}) => ({ id: 'fam-1', familyId: 'fam-1', state: 'ACTIVE', role: 'MEMBER', planName: 'Gold', branchName: 'Main', primaryName: 'Sara K.', organizationId: 'org-1', businessId: 'biz-1', branchId: 'br-1',
  myFamilyMemberId: 'fm-me', allowedActions: { qr: { allowed: true, reasonCode: null } }, ...over })

beforeEach(() => { vi.restoreAllMocks() })

describe('member view with the reduced fields', () => {
  it('shows plan, branch, payer short name and state; no payer-only actions or ids', async () => {
    vi.spyOn(familiesApi, 'getFamily').mockResolvedValue({ family: memberDetail().family, members: memberDetail().members, allowedActions: memberDetail().family.allowedActions } as any)
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [memberRow()] as any })
    wrap(<FamilyDetailPage />)
    const view = await screen.findByTestId('family-member-view')
    expect(view.textContent).toContain('Gold · Main')
    expect(view.textContent).toContain('Sara K.')
    expect(screen.queryByTestId('family-cancel-open')).toBeNull()
    expect(screen.queryByTestId('family-view')).toBeNull()
    expect(screen.queryByText(/invite/i)).toBeNull()
  })

  it('the QR comes from the member row in the list, with the member\'s own roster id', async () => {
    vi.spyOn(familiesApi, 'getFamily').mockResolvedValue({ family: memberDetail().family, members: memberDetail().members } as any)
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [memberRow()] as any })
    const qr = vi.spyOn(familiesApi, 'getQr').mockResolvedValue({ qrCode: 'code', expiresIn: 60 })
    wrap(<FamilyDetailPage />)
    ;(await screen.findByRole('button', { name: 'Show QR' })).click()
    await waitFor(() => expect(qr).toHaveBeenCalledWith('fam-1', 'fm-me', 'org-1'))
  })

  it('does not crash or go blank when the list row is missing and the member has no actions or ids', async () => {
    vi.spyOn(familiesApi, 'getFamily').mockResolvedValue({ family: { ...memberDetail().family, allowedActions: undefined }, members: undefined } as any)
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [] })
    wrap(<FamilyDetailPage />)
    const view = await screen.findByTestId('family-member-view')
    expect(view.textContent).toContain('Gold')
    expect(screen.getByTestId('member-qr-unavailable')).toBeTruthy()
  })

  it('a member of a still-unpaid family never gets the payer\'s builder', async () => {
    vi.spyOn(familiesApi, 'getFamily').mockResolvedValue({ family: memberDetail('PENDING').family, members: memberDetail().members } as any)
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [memberRow({ state: 'PENDING', pricingOptionId: 'opt-f' })] as any })
    wrap(<FamilyDetailPage />)
    expect(await screen.findByTestId('family-member-view')).toBeTruthy()
    expect(screen.queryByTestId('family-slot-2')).toBeNull()
  })

  it('FamilyView copes with a roster row that has no name, email, ids or actions', () => {
    wrap(<FamilyView familyId="fam-1" onChanged={vi.fn()} detail={{ family: { state: 'ACTIVE', planName: 'Gold' } as any, members: [{ familyMemberId: 'fm-me', state: 'ACTIVE' }] }} />)
    expect(screen.getByTestId('family-member-fm-me')).toBeTruthy()
    expect(screen.queryByTestId('family-cancel-open')).toBeNull()
  })
})

describe('a person who has left the family', () => {
  it.each([404])('the server refusal (%s family_not_found) shows friendly copy and no raw code', async (status) => {
    vi.spyOn(familiesApi, 'getFamily').mockRejectedValue(apiError(status, 'family_not_found', 'Family not found.'))
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [] })
    wrap(<FamilyDetailPage />)
    await screen.findByText(FAMILY_COPY.familyLeft.en)
    expect(document.body.textContent).not.toContain('family_not_found')
  })
})

describe('list errors in plain copy', () => {
  it.each([
    [503, 'family_tenant_limit_exceeded', /too many gyms/i],
    [422, 'family_list_window_exceeded', /too far down/i],
    [422, 'family_invitation_list_window_exceeded', /too far down/i],
    [422, 'family_list_membership_window_exceeded', /too many families/i],
    [503, 'family_tenant_lookup_unavailable', /try again/i],
  ])('%s %s', async (status, code, text) => {
    const e = apiError(status, code)
    const r = resolveApiError(e)
    expect(r.message).toMatch(text)
    expect(r.message).not.toContain(code)
    expect(r.message).not.toContain('raw server text')
  })

  it('the families page prints it, not the code', async () => {
    vi.spyOn(familiesApi, 'listFamilies').mockRejectedValue(apiError(422, 'family_list_window_exceeded'))
    wrap(<FamiliesPage />)
    await waitFor(() => expect(document.body.textContent).toMatch(/too far down/i))
    expect(document.body.textContent).not.toContain('family_list_window_exceeded')
  })

  it('each new code has an Urdu and Arabic line', () => {
    for (const c of ['family_list_membership_window_exceeded', 'family_tenant_limit_exceeded', 'family_list_window_exceeded', 'family_invitation_list_window_exceeded', 'family_tenant_lookup_unavailable']) {
      expect(resolveApiError(apiError(422, c), 'ur').message).toMatch(/[؀-ۿ]/)
      expect(resolveApiError(apiError(422, c), 'ar').message).toMatch(/[؀-ۿ]/)
    }
  })
})

describe('partial lists', () => {
  const note = FAMILY_COPY.listPartial.en
  it('families: shows the note when partial is true, still lists the rows, and nothing when false', async () => {
    const list = vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [memberRow()] as any, partial: true, skippedInactiveTenantCount: 1, skippedUnprovisionedTenantCount: 0 })
    const a = wrap(<FamiliesPage />)
    await screen.findByTestId('family-fam-1')
    expect(screen.getByTestId('list-partial').textContent).toBe(note)
    a.unmount()
    list.mockResolvedValue({ families: [memberRow()] as any, partial: false })
    wrap(<FamiliesPage />)
    await screen.findByTestId('family-fam-1')
    expect(screen.queryByTestId('list-partial')).toBeNull()
  })

  it('families: an empty but partial list shows the note, not the empty state', async () => {
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [], partial: true })
    wrap(<FamiliesPage />)
    expect((await screen.findByTestId('list-partial')).textContent).toBe(note)
  })

  it('invitations: shows the note when partial is true and not otherwise', async () => {
    const page = vi.spyOn(familiesApi, 'listInvitationsPage').mockResolvedValue({ invitations: [{ id: 'i1', state: 'INVITED', expiresAt: '2099-01-01T00:00:00Z', payerName: 'Sara K.' }], partial: true } as any)
    const a = wrap(<FamilyInvitationsPage />)
    expect((await screen.findByTestId('list-partial')).textContent).toBe(note)
    a.unmount()
    page.mockResolvedValue({ invitations: [{ id: 'i1', state: 'INVITED', expiresAt: '2099-01-01T00:00:00Z' }], partial: false } as any)
    wrap(<FamilyInvitationsPage />)
    await screen.findByTestId('family-invitation-i1')
    expect(screen.queryByTestId('list-partial')).toBeNull()
  })

  it('the API reads partial and the skipped counts from the response, and defaults to false', async () => {
    const client = (await import('@/lib/api/client')).default
    vi.spyOn(client, 'get').mockResolvedValueOnce({ data: { data: { families: [], partial: true, skippedInactiveTenantCount: 2, skippedUnprovisionedTenantCount: 1 } } } as any)
    expect(await familiesApi.listFamilies()).toMatchObject({ partial: true, skippedInactiveTenantCount: 2, skippedUnprovisionedTenantCount: 1 })
    vi.spyOn(client, 'get').mockResolvedValueOnce({ data: { data: { invitations: [] } } } as any)
    expect(await familiesApi.listInvitationsPage()).toMatchObject({ invitations: [], partial: false })
  })
})

describe('paging uses hasMore, never partial (server 2c3bef9f)', () => {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => memberRow({ id: `fam-${i}`, familyId: `fam-${i}` })) as any

  it('families: partial true with hasMore false shows the note but no next page', async () => {
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: rows(2), partial: true, hasMore: false, pagination: { total: 2, page: 1, limit: 10, totalPages: 1 } })
    wrap(<FamiliesPage />)
    await screen.findByTestId('family-fam-0')
    expect(screen.getByTestId('list-partial')).toBeTruthy()
    expect(screen.queryByTestId('families-paging')).toBeNull()
  })

  it('families: hasMore true without partial shows Next and no gym note, and Next asks for page 2', async () => {
    const list = vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: rows(2), partial: false, hasMore: true, pagination: { total: 30, page: 1, limit: 10, totalPages: 3 } })
    wrap(<FamiliesPage />)
    await screen.findByTestId('family-fam-0')
    expect(screen.queryByTestId('list-partial')).toBeNull()
    const next = screen.getByRole('button', { name: FAMILY_COPY.nextPage.en }) as HTMLButtonElement
    expect(next.disabled).toBe(false)
    fireEvent.click(next)
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ page: 2, limit: 10 }))
  })

  it('families: the last page of the 200-row window disables Next even when totalPages is larger', async () => {
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: rows(2), hasMore: false, pagination: { total: 450, page: 1, limit: 10, totalPages: 45 } })
    wrap(<FamiliesPage />)
    await screen.findByTestId('family-fam-0')
    expect((screen.getByRole('button', { name: FAMILY_COPY.nextPage.en }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('invitations: hasMore pages the inbox, partial does not', async () => {
    const inv = (id: string) => ({ id, state: 'INVITED', expiresAt: '2099-01-01T00:00:00Z' })
    const page = vi.spyOn(familiesApi, 'listInvitationsPage').mockResolvedValue({ invitations: [inv('a')], partial: true, hasMore: false } as any)
    const a = wrap(<FamilyInvitationsPage />)
    await screen.findByTestId('family-invitation-a')
    expect(screen.getByTestId('list-partial')).toBeTruthy()
    expect(screen.queryByTestId('invitations-paging')).toBeNull()
    a.unmount()
    page.mockResolvedValue({ invitations: [inv('a')], partial: false, hasMore: true } as any)
    wrap(<FamilyInvitationsPage />)
    await screen.findByTestId('family-invitation-a')
    expect(screen.queryByTestId('list-partial')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: FAMILY_COPY.nextPage.en }))
    await waitFor(() => expect(page).toHaveBeenLastCalledWith(undefined, { page: 2, limit: 20 }))
  })

  it('the API reads hasMore (true, false, or absent)', async () => {
    const client = (await import('@/lib/api/client')).default
    const get = vi.spyOn(client, 'get')
    get.mockResolvedValueOnce({ data: { data: { families: [], hasMore: true } } } as any)
    expect((await familiesApi.listFamilies()).hasMore).toBe(true)
    get.mockResolvedValueOnce({ data: { data: { invitations: [], hasMore: false } } } as any)
    expect((await familiesApi.listInvitationsPage()).hasMore).toBe(false)
    get.mockResolvedValueOnce({ data: { data: { families: [] } } } as any)
    expect((await familiesApi.listFamilies()).hasMore).toBeUndefined()
  })
})

describe('member screen uses the member row (server 2c3bef9f)', () => {
  it('shows the branch name from the member\'s own row and keeps its false invite and remove actions', async () => {
    const d = memberDetail()
    const own = { ...d.members[0], branchName: 'Own Branch' }
    vi.spyOn(familiesApi, 'getFamily').mockResolvedValue({ family: d.family, members: [own] } as any)
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [memberRow({ branchName: undefined })] as any })
    wrap(<FamilyDetailPage />)
    const view = await screen.findByTestId('family-member-view')
    expect(view.textContent).toContain('Gold · Own Branch')
    expect(screen.queryByText(/invite|remove/i)).toBeNull()
  })

  it('works when the list row is missing: branch name still comes from the member row', async () => {
    const d = memberDetail()
    vi.spyOn(familiesApi, 'getFamily').mockResolvedValue({ family: d.family, members: [{ ...d.members[0], branchName: 'Own Branch' }] } as any)
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [] })
    wrap(<FamilyDetailPage />)
    expect((await screen.findByTestId('family-member-view')).textContent).toContain('Own Branch')
    expect(screen.getByTestId('member-qr-unavailable')).toBeTruthy()
  })
})
