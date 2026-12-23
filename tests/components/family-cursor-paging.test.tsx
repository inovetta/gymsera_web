import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import FamiliesPage from '@/app/(dashboard)/traveler/families/page'
import FamilyInvitationsPage from '@/app/(dashboard)/traveler/family-invitations/page'
import FamilyInvitationPage from '@/app/(dashboard)/traveler/family-invitations/[id]/page'
import { familiesApi, WALK_MAX_PAGES } from '@/lib/api/families'
import { FAMILY_COPY, listCountText } from '@/lib/families'

/** Server 05dd75c3: keyset cursor paging. No cursor for page 1, nextCursor for the next, never page numbers or offsets. */
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({ id: 'inv-target' }),
  useSearchParams: () => new URLSearchParams(''),
  usePathname: () => '/',
}))
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }))

const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)
const fam = (id: string) => ({ id, familyId: id, state: 'ACTIVE', role: 'PAYER', planName: `Plan ${id}`, branchName: 'Main' }) as any
const inv = (id: string) => ({ id, state: 'INVITED', expiresAt: '2099-01-01T00:00:00Z', payerName: 'Sara K.', planName: 'Gold' }) as any
const cursorError = (status = 422) => ({ response: { status, data: { success: false, message: 'The family list cursor is invalid.', error: { code: 'family_cursor_invalid', message: 'The family list cursor is invalid.' } } } })
const SHOW_MORE = { name: FAMILY_COPY.showMore.en }

beforeEach(() => { vi.restoreAllMocks() })

describe('families list: cursor paging', () => {
  it('first page sends no cursor; Show more sends the last nextCursor and appends', async () => {
    const list = vi.spyOn(familiesApi, 'listFamilies').mockImplementation(async (p: any) =>
      (p?.cursor === 'c1' ? { families: [fam('f2')], hasMore: false, nextCursor: null } : { families: [fam('f1')], hasMore: true, nextCursor: 'c1' }) as any)
    wrap(<FamiliesPage />)
    await screen.findByTestId('family-f1')
    expect(list.mock.calls[0][0]).toEqual({ cursor: undefined, limit: 10 })
    fireEvent.click(screen.getByRole('button', SHOW_MORE))
    await screen.findByTestId('family-f2')
    expect(list).toHaveBeenLastCalledWith({ cursor: 'c1', limit: 10 })
    expect(screen.getByTestId('family-f1')).toBeTruthy()
  })

  it('hasMore false: no Show more control', async () => {
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [fam('f1')], hasMore: false, nextCursor: null } as any)
    wrap(<FamiliesPage />)
    await screen.findByTestId('family-f1')
    expect(screen.queryByRole('button', SHOW_MORE)).toBeNull()
  })

  it('old server (no nextCursor, no hasMore): the page works and offers no Show more', async () => {
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [fam('f1')] } as any)
    wrap(<FamiliesPage />)
    await screen.findByTestId('family-f1')
    expect(screen.queryByRole('button', SHOW_MORE)).toBeNull()
  })

  it('partial never makes a Show more control, and the gym note shows only when partial is true', async () => {
    vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [fam('f1')], partial: true, hasMore: false, nextCursor: null } as any)
    wrap(<FamiliesPage />)
    await screen.findByTestId('family-f1')
    expect(screen.getByTestId('list-partial')).toBeTruthy()
    expect(screen.queryByRole('button', SHOW_MORE)).toBeNull()
  })

  it('totalCapped true: no exact total is printed; exact total otherwise', async () => {
    const list = vi.spyOn(familiesApi, 'listFamilies').mockResolvedValue({ families: [fam('f1')], hasMore: false, total: 500, totalCapped: true } as any)
    const a = wrap(<FamiliesPage />)
    await screen.findByTestId('family-f1')
    expect(screen.getByTestId('list-count').textContent).toBe('Showing 1')
    expect(document.body.textContent).not.toContain('500')
    a.unmount()
    list.mockResolvedValue({ families: [fam('f1')], hasMore: false, total: 1, totalCapped: false } as any)
    wrap(<FamiliesPage />)
    await screen.findByTestId('family-f1')
    expect(screen.getByTestId('list-count').textContent).toBe('Showing 1 of 1')
  })

  it('a rejected cursor reloads from the first page with a short message, no raw code', async () => {
    const list = vi.spyOn(familiesApi, 'listFamilies').mockImplementation(async (p: any) => {
      if (p?.cursor === 'stale') throw cursorError()
      return { families: [fam('fresh')], hasMore: false, nextCursor: null } as any
    })
    list.mockResolvedValueOnce({ families: [fam('old')], hasMore: true, nextCursor: 'stale' } as any)
    wrap(<FamiliesPage />)
    await screen.findByTestId('family-old')
    fireEvent.click(screen.getByRole('button', SHOW_MORE))
    await screen.findByTestId('family-fresh')
    expect(screen.queryByTestId('family-old')).toBeNull()
    expect(screen.getByTestId('list-reloaded').textContent).toBe(FAMILY_COPY.listReloaded.en)
    expect(document.body.textContent).not.toContain('family_cursor_invalid')
    expect(list.mock.calls.at(-1)![0]).toEqual({ cursor: undefined, limit: 10 })
  })

  it('refresh (the retry after an error) starts again from the first page', async () => {
    const list = vi.spyOn(familiesApi, 'listFamilies').mockRejectedValueOnce({ response: { status: 503, data: { error: { code: 'family_tenant_lookup_unavailable' } } } })
    list.mockResolvedValue({ families: [fam('f1')], hasMore: true, nextCursor: 'c9' } as any)
    wrap(<FamiliesPage />)
    fireEvent.click(await screen.findByRole('button', { name: /try again|retry/i }))
    await screen.findByTestId('family-f1')
    expect(list.mock.calls.at(-1)![0]).toEqual({ cursor: undefined, limit: 10 })
  })
})

describe('invitation inbox: cursor paging', () => {
  it('first page, Show more with the cursor, and a rejected cursor reloads', async () => {
    const page = vi.spyOn(familiesApi, 'listInvitationsPage').mockImplementation(async (_o: any, p: any) =>
      (p?.cursor === 'c1' ? { invitations: [inv('b')], hasMore: false, nextCursor: null } : { invitations: [inv('a')], hasMore: true, nextCursor: 'c1' }) as any)
    wrap(<FamilyInvitationsPage />)
    await screen.findByTestId('family-invitation-a')
    expect(page.mock.calls[0][1]).toEqual({ cursor: undefined, limit: 20 })
    fireEvent.click(screen.getByRole('button', SHOW_MORE))
    await screen.findByTestId('family-invitation-b')
    expect(page).toHaveBeenLastCalledWith(undefined, { cursor: 'c1', limit: 20 })
  })

  it('rejected cursor: reloads the first page with the short message', async () => {
    const page = vi.spyOn(familiesApi, 'listInvitationsPage').mockImplementation(async (_o: any, p: any) => {
      if (p?.cursor) throw cursorError()
      return { invitations: [inv('a')], hasMore: true, nextCursor: 'stale' } as any
    })
    wrap(<FamilyInvitationsPage />)
    await screen.findByTestId('family-invitation-a')
    fireEvent.click(screen.getByRole('button', SHOW_MORE))
    await screen.findByTestId('list-reloaded')
    expect(page.mock.calls.at(-1)![1]).toEqual({ cursor: undefined, limit: 20 })
    expect(screen.getByTestId('family-invitation-a')).toBeTruthy()
  })

  it('old server: first page only, no Show more', async () => {
    vi.spyOn(familiesApi, 'listInvitationsPage').mockResolvedValue({ invitations: [inv('a')] } as any)
    wrap(<FamilyInvitationsPage />)
    await screen.findByTestId('family-invitation-a')
    expect(screen.queryByRole('button', SHOW_MORE)).toBeNull()
  })
})

describe('invitation by id follows cursors, bounded', () => {
  it('finds an invitation on the third page by following nextCursor, never one big request', async () => {
    const page = vi.spyOn(familiesApi, 'listInvitationsPage').mockImplementation(async (_o: any, p: any) => {
      if (!p?.cursor) return { invitations: [inv('x1')], hasMore: true, nextCursor: 'c1' } as any
      if (p.cursor === 'c1') return { invitations: [inv('x2')], hasMore: true, nextCursor: 'c2' } as any
      return { invitations: [inv('inv-target')], hasMore: false, nextCursor: null } as any
    })
    wrap(<FamilyInvitationPage />)
    expect(await screen.findByTestId('family-invitation-inv-target')).toBeTruthy()
    expect(page.mock.calls.map((c) => c[1])).toEqual([{ cursor: undefined, limit: 20 }, { cursor: 'c1', limit: 20 }, { cursor: 'c2', limit: 20 }])
  })

  it('stops after the page bound and shows the not-available message', async () => {
    const page = vi.spyOn(familiesApi, 'listInvitationsPage').mockImplementation(async (_o: any, p: any) =>
      ({ invitations: [inv(`n-${p?.cursor ?? 0}`)], hasMore: true, nextCursor: `${(Number(p?.cursor) || 0) + 1}` }) as any)
    wrap(<FamilyInvitationPage />)
    await screen.findByText(FAMILY_COPY.invitationGone.en)
    expect(page).toHaveBeenCalledTimes(WALK_MAX_PAGES)
  })

  it('a rejected cursor restarts once from the first page', async () => {
    let first = true
    const page = vi.spyOn(familiesApi, 'listInvitationsPage').mockImplementation(async (_o: any, p: any) => {
      if (!p?.cursor) return { invitations: first ? [inv('x1')] : [inv('inv-target')], hasMore: first, nextCursor: first ? 'c1' : null } as any
      first = false
      throw cursorError()
    })
    wrap(<FamilyInvitationPage />)
    expect(await screen.findByTestId('family-invitation-inv-target')).toBeTruthy()
    expect(page.mock.calls.filter((c) => !(c[1] as any)?.cursor).length).toBe(2)
  })

  it('old server (no nextCursor): only the first page is read', async () => {
    const page = vi.spyOn(familiesApi, 'listInvitationsPage').mockResolvedValue({ invitations: [inv('x1')] } as any)
    wrap(<FamilyInvitationPage />)
    await screen.findByText(FAMILY_COPY.invitationGone.en)
    expect(page).toHaveBeenCalledTimes(1)
  })
})

describe('listCountText', () => {
  it('prints an exact total only when it is exact', () => {
    expect(listCountText(3, 10, false)).toBe('Showing 3 of 10')
    expect(listCountText(3, 10, undefined)).toBe('Showing 3 of 10')
    expect(listCountText(3, 10, true)).toBe('Showing 3')
    expect(listCountText(3, undefined, false)).toBe('Showing 3')
  })
})

describe('API: only cursor and limit are sent', () => {
  it('lists send cursor and limit and no page or offset; the first page sends no cursor', async () => {
    const client = (await import('@/lib/api/client')).default
    const get = vi.spyOn(client, 'get').mockResolvedValue({ data: { data: { families: [], invitations: [], hasMore: true, nextCursor: 'n1', totalCapped: true }, pagination: { total: 7, limit: 10 } } } as any)
    const r = await familiesApi.listFamilies({ limit: 10 })
    expect(get).toHaveBeenLastCalledWith('/me/families', { params: { limit: 10 } })
    expect(r).toMatchObject({ nextCursor: 'n1', hasMore: true, totalCapped: true, total: 7 })
    await familiesApi.listInvitationsPage(undefined, { cursor: 'n1', limit: 20 })
    expect(get).toHaveBeenLastCalledWith('/me/family-invitations', { params: { limit: 20, cursor: 'n1' } })
    const cfg = get.mock.calls.at(-1)![1] as any
    expect(cfg.params).not.toHaveProperty('page')
    expect(cfg.params).not.toHaveProperty('offset')
  })
})

describe.each([400, 422])('bad or expired cursor arriving as HTTP %i', (status) => {
  it('families list: matched on the code, reloads from the first page', async () => {
    const list = vi.spyOn(familiesApi, 'listFamilies').mockImplementation(async (p: any) => {
      if (p?.cursor === 'old') throw cursorError(status)
      return { families: [fam('f1')], hasMore: true, nextCursor: 'old' } as any
    })
    wrap(<FamiliesPage />)
    await screen.findByTestId('family-f1')
    fireEvent.click(screen.getByRole('button', SHOW_MORE))
    await screen.findByTestId('list-reloaded')
    expect(list.mock.calls.at(-1)![0]).toEqual({ cursor: undefined, limit: 10 })
  })

  it('invitation inbox: matched on the code, reloads from the first page', async () => {
    const page = vi.spyOn(familiesApi, 'listInvitationsPage').mockImplementation(async (_o: any, p: any) => {
      if (p?.cursor) throw cursorError(status)
      return { invitations: [inv('a')], hasMore: true, nextCursor: 'old' } as any
    })
    wrap(<FamilyInvitationsPage />)
    await screen.findByTestId('family-invitation-a')
    fireEvent.click(screen.getByRole('button', SHOW_MORE))
    await screen.findByTestId('list-reloaded')
    expect(page.mock.calls.at(-1)![1]).toEqual({ cursor: undefined, limit: 20 })
  })

  it('invitation by id: restarts from the first page', async () => {
    let rejected = false
    const page = vi.spyOn(familiesApi, 'listInvitationsPage').mockImplementation(async (_o: any, p: any) => {
      if (!p?.cursor) return { invitations: [rejected ? inv('inv-target') : inv('x1')], hasMore: !rejected, nextCursor: rejected ? null : 'c1' } as any
      rejected = true
      throw cursorError(status)
    })
    wrap(<FamilyInvitationPage />)
    await screen.findByTestId('family-invitation-inv-target')
    expect(page.mock.calls.filter((c) => !(c[1] as any)?.cursor).length).toBe(2)
  })
})

describe('isCursorRejected', () => {
  it('uses the code or a cursor invalid/expired message, never the status', async () => {
    const { isCursorRejected } = await import('@/lib/api/families')
    expect(isCursorRejected({ response: { status: 400, data: { error: { code: 'family_cursor_invalid' } } } })).toBe(true)
    expect(isCursorRejected({ response: { status: 422, data: { code: 'family_cursor_invalid' } } })).toBe(true)
    expect(isCursorRejected({ response: { status: 400, data: { message: 'Cursor invalid or expired' } } })).toBe(true)
    expect(isCursorRejected({ response: { status: 422, data: { error: { code: 'family_list_window_exceeded', message: 'Too many.' } } } })).toBe(false)
    expect(isCursorRejected({ response: { status: 400, data: { error: { code: 'validation_error' } } } })).toBe(false)
  })
})

describe('invitation inbox: refresh after accept or decline', () => {
  it.each(['accept', 'decline'] as const)('%s reloads from the first page and the handled invitation disappears', async (act) => {
    let handled = false
    const page = vi.spyOn(familiesApi, 'listInvitationsPage').mockImplementation(async () =>
      (handled ? { invitations: [inv('b')], hasMore: false, nextCursor: null } : { invitations: [inv('a'), inv('b')], hasMore: true, nextCursor: 'c1' }) as any)
    vi.spyOn(familiesApi, 'accept').mockImplementation(async () => { handled = true; return { familyId: 'fam-1' } as any })
    vi.spyOn(familiesApi, 'decline').mockImplementation(async () => { handled = true; return {} as any })
    wrap(<FamilyInvitationsPage />)
    const card = await screen.findByTestId('family-invitation-a')
    fireEvent.click(within(card).getByRole('button', { name: act === 'accept' ? 'Accept' : 'Decline' }))
    await screen.findByTestId('invitation-handled')
    await waitFor(() => expect(screen.queryByTestId('family-invitation-a')).toBeNull())
    expect(screen.getByTestId('family-invitation-b')).toBeTruthy()
    expect(page.mock.calls.length).toBe(2)
    expect(page.mock.calls[1][1]).toEqual({ cursor: undefined, limit: 20 })
  })
})
