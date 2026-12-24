import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }))
vi.mock('@/lib/api/client', () => ({ default: api }))

import { familiesApi, gymHeader } from '@/lib/api/families'

const ORG = 'org-123'
const H = { headers: { 'X-Organization-Id': ORG } }
const lastConfig = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)!.at(-1)

beforeEach(() => {
  api.get.mockReset().mockResolvedValue({ data: { data: {} } })
  api.post.mockReset().mockResolvedValue({ data: { data: {} } })
  api.delete.mockReset().mockResolvedValue({ data: { data: {} } })
})

describe('X-Organization-Id (the tenant id) on every family call, never required', () => {
  it('gymHeader sends nothing when the organizationId is unknown', () => {
    expect(gymHeader(undefined)).toBeUndefined()
    expect(gymHeader('')).toBeUndefined()
    expect(gymHeader(ORG)).toEqual(H)
  })

  it.each([
    ['createDraft', () => familiesApi.createDraft({ familyPlanId: 'fp', branchId: 'br' }, ORG), api.post],
    ['invite', () => familiesApi.invite('f1', { slotNumber: 2, email: 'a@b.c', relationship: 'SPOUSE' }, ORG), api.post],
    ['removeInvitation', () => familiesApi.removeInvitation('f1', 'i1', ORG), api.delete],
    ['accept', () => familiesApi.accept('i1', ORG), api.post],
    ['decline', () => familiesApi.decline('i1', ORG), api.post],
    ['quote', () => familiesApi.quote({ familyId: 'f1', pricingOptionId: 'o1' }, ORG), api.post],
    ['checkout', () => familiesApi.checkout({ familyId: 'f1', quoteId: 'q1', idempotencyKey: 'k' }, ORG), api.post],
    ['getFamily', () => familiesApi.getFamily('f1', ORG), api.get],
    ['getQr', () => familiesApi.getQr('f1', 'm1', ORG), api.get],
    ['cancel', () => familiesApi.cancel('f1', 'a long enough reason', ORG), api.post],
    ['listInvitations', () => familiesApi.listInvitations(ORG), api.get],
    ['listFamilies', () => familiesApi.listFamilies({ limit: 5 }, ORG), api.get],
    ['findFamilyRow', () => familiesApi.findFamilyRow('f1', ORG), api.get],
    ['findInvitation', () => familiesApi.findInvitation('i1', ORG), api.get],
  ])('%s sends the header', async (_n, call, spy) => {
    await call()
    expect(lastConfig(spy as ReturnType<typeof vi.fn>)).toMatchObject(H)
  })

  it('does not send the header, and does not invent one, when the gym is unknown', async () => {
    await familiesApi.createDraft({ familyPlanId: 'fp', branchId: 'br' })
    expect(api.post.mock.calls[0][2]).toBeUndefined()
    await familiesApi.accept('i1')
    expect(api.post.mock.calls[1][2]).toBeUndefined()
  })

  it('keeps the cursor and limit next to the header and never sends page or offset', async () => {
    await familiesApi.listFamilies({ cursor: 'c1', limit: 10 }, ORG)
    expect(lastConfig(api.get)).toEqual({ params: { limit: 10, cursor: 'c1' }, ...H })
  })
})
