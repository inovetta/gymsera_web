import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import FamilyInvitationPage from '@/app/(dashboard)/traveler/family-invitations/[id]/page'
import FamilyInvitationsPage from '@/app/(dashboard)/traveler/family-invitations/page'
import FamiliesPage from '@/app/(dashboard)/traveler/families/page'
import FamilyDetailPage from '@/app/(dashboard)/traveler/families/[id]/page'
import { FamilyInvitationCard } from '@/components/features/family-invitation-card'
import { familiesApi } from '@/lib/api/families'
import { familyHref } from '@/lib/families'

/**
 * Server d0f05c46: the server finds the gym itself (platform link table), lists merge across gyms, and every row and deep link
 * carries businessId and branchId. X-Organization-Id is optional extra safety and is the TENANT id (organizationId).
 */
let search = ''
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({ id: 'inv-1' }),
  useSearchParams: () => new URLSearchParams(search),
  usePathname: () => '/',
}))
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }))

const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)

const inv = (over: any = {}) => ({
  id: 'inv-1', familyId: 'fam-9', state: 'INVITED', expiresAt: '2099-01-08T00:00:00Z', createdAt: '2098-01-01T00:00:00Z',
  payerName: 'Sara K.', planName: 'Gold', branchName: 'Main',
  organizationId: 'org-1', businessId: 'biz-1', branchId: 'br-1', ...over,
})

beforeEach(() => { vi.restoreAllMocks(); search = '' })

describe('familyHref', () => {
  it('adds businessId and branchId when the row has them, and nothing when it does not', () => {
    expect(familyHref({ id: 'f1', businessId: 'b1', branchId: 'br1' })).toBe('/traveler/families/f1?businessId=b1&branchId=br1')
    expect(familyHref({ familyId: 'f1' })).toBe('/traveler/families/f1')
    expect(familyHref({ id: 'f1', businessId: null, branchId: null })).toBe('/traveler/families/f1')
  })
  it('never puts organizationId in an address', () => {
    expect(familyHref({ id: 'f1', businessId: 'b1', organizationId: 'org-1' } as any)).not.toContain('org-1')
  })
})

describe('lists no longer depend on one gym', () => {
  it('the family list and the invitation inbox are asked with no gym header', async () => {
    const list = vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [], pagination: undefined })
    wrap(<FamiliesPage />)
    await waitFor(() => expect(list).toHaveBeenCalled())
    expect(list.mock.calls[0][1]).toBeUndefined()
    const inbox = vi.spyOn(familiesApi, 'listInvitationsPage').mockResolvedValue({ invitations: [] } as any)
    wrap(<FamilyInvitationsPage />)
    await waitFor(() => expect(inbox).toHaveBeenCalled())
    expect(inbox.mock.calls[0][0]).toBeUndefined()
  })

  it('rows from several gyms link with their own businessId and branchId', async () => {
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({
      families: [
        { id: 'fam-1', familyId: 'fam-1', state: 'ACTIVE', role: 'PAYER', planName: 'A', organizationId: 'org-1', businessId: 'biz-1', branchId: 'br-1' },
        { id: 'fam-2', familyId: 'fam-2', state: 'ACTIVE', role: 'MEMBER', planName: 'B', organizationId: 'org-2', businessId: 'biz-2', branchId: 'br-2' },
        { id: 'fam-3', familyId: 'fam-3', state: 'ACTIVE', role: 'MEMBER', planName: 'C' },
      ] as any,
    })
    wrap(<FamiliesPage />)
    const href = async (id: string) => (await screen.findByTestId(`family-${id}`)).querySelector('a')!.getAttribute('href')
    expect(await href('fam-1')).toBe('/traveler/families/fam-1?businessId=biz-1&branchId=br-1')
    expect(await href('fam-2')).toBe('/traveler/families/fam-2?businessId=biz-2&branchId=br-2')
    expect(await href('fam-3')).toBe('/traveler/families/fam-3')
  })
})

describe('invitee: notification or email link, accept, decline', () => {
  it.each([['with the businessId and branchId query', '?businessId=biz-1&branchId=br-1'], ['without any query', '']])('opens the invitation %s', async (_n, q) => {
    search = q.replace(/^\?/, '')
    const list = vi.spyOn(familiesApi, 'listInvitationsPage').mockResolvedValue({ invitations: [inv()] } as any)
    wrap(<FamilyInvitationPage />)
    expect(await screen.findByTestId('family-invitation-inv-1')).toBeTruthy()
    expect(list.mock.calls[0][0]).toBeUndefined()
  })

  it('accept sends organizationId from the row, then links to the family with businessId and branchId', async () => {
    const accept = vi.spyOn(familiesApi, 'accept').mockResolvedValue({ familyId: 'fam-9', state: 'ACCEPTED' })
    wrap(<FamilyInvitationCard invitation={inv() as any} />)
    screen.getByRole('button', { name: /accept/i }).click()
    await waitFor(() => expect(accept).toHaveBeenCalledWith('inv-1', 'org-1'))
    const link = await screen.findByRole('link')
    expect(link.getAttribute('href')).toBe('/traveler/families/fam-9?businessId=biz-1&branchId=br-1')
  })

  it('accept and decline work with no header when the row has no organizationId', async () => {
    const accept = vi.spyOn(familiesApi, 'accept').mockResolvedValue({ familyId: 'fam-9', state: 'ACCEPTED' })
    wrap(<FamilyInvitationCard invitation={inv({ organizationId: undefined, businessId: undefined, branchId: undefined }) as any} />)
    screen.getByRole('button', { name: /accept/i }).click()
    await waitFor(() => expect(accept).toHaveBeenCalledWith('inv-1', undefined))
    expect((await screen.findByRole('link')).getAttribute('href')).toBe('/traveler/families/fam-9')
  })

  it('never sends a businessId as the header', async () => {
    const decline = vi.spyOn(familiesApi, 'decline').mockResolvedValue({ state: 'DECLINED' })
    wrap(<FamilyInvitationCard invitation={inv({ organizationId: undefined }) as any} />)
    screen.getByRole('button', { name: /decline/i }).click()
    await waitFor(() => expect(decline).toHaveBeenCalledWith('inv-1', undefined))
  })
})

describe('opening a family from a notification or email link', () => {
  const detail = { family: { id: 'fam-1', state: 'ACTIVE', planName: 'Gold', organizationId: 'org-1', businessId: 'biz-1', branchId: 'br-1', role: 'PAYER' }, members: [], allowedActions: {} }
  it.each([['with the businessId and branchId query', 'businessId=biz-1&branchId=br-1'], ['without any query', '']])('reads the family %s, with no header', async (_n, q) => {
    search = q
    const get = vi.spyOn(familiesApi, 'getFamily').mockResolvedValue(detail as any)
    vi.mock('@/lib/api/discovery', () => ({ discoveryApi: { getBusiness: vi.fn(), getPaymentDetails: vi.fn() } }))
    wrap(<FamilyDetailPage />)
    expect(await screen.findByTestId('family-view')).toBeTruthy()
    expect(get.mock.calls[0]).toEqual(['inv-1'])
  })
})
