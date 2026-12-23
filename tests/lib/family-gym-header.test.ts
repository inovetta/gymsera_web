import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }))
vi.mock('@/lib/api/client', () => ({ default: api }))

import { familiesApi, gymHeader } from '@/lib/api/families'

const BIZ = 'biz-123'
const H = { headers: { 'X-Organization-Id': BIZ } }
const lastConfig = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)!.at(-1)

beforeEach(() => {
  api.get.mockReset().mockResolvedValue({ data: { data: {} } })
  api.post.mockReset().mockResolvedValue({ data: { data: {} } })
  api.delete.mockReset().mockResolvedValue({ data: { data: {} } })
})

describe('X-Organization-Id on every family call', () => {
  it('gymHeader sends nothing when the gym is unknown', () => {
    expect(gymHeader(undefined)).toBeUndefined()
    expect(gymHeader('')).toBeUndefined()
    expect(gymHeader(BIZ)).toEqual(H)
  })

  it.each([
    ['createDraft', () => familiesApi.createDraft({ familyPlanId: 'fp', branchId: 'br' }, BIZ), api.post],
    ['invite', () => familiesApi.invite('f1', { slotNumber: 2, email: 'a@b.c', relationship: 'SPOUSE' }, BIZ), api.post],
    ['removeInvitation', () => familiesApi.removeInvitation('f1', 'i1', BIZ), api.delete],
    ['accept', () => familiesApi.accept('i1', BIZ), api.post],
    ['decline', () => familiesApi.decline('i1', BIZ), api.post],
    ['quote', () => familiesApi.quote({ familyId: 'f1', pricingOptionId: 'o1' }, BIZ), api.post],
    ['checkout', () => familiesApi.checkout({ familyId: 'f1', quoteId: 'q1', idempotencyKey: 'k' }, BIZ), api.post],
    ['getFamily', () => familiesApi.getFamily('f1', BIZ), api.get],
    ['getQr', () => familiesApi.getQr('f1', 'm1', BIZ), api.get],
    ['cancel', () => familiesApi.cancel('f1', 'a long enough reason', BIZ), api.post],
    ['listInvitations', () => familiesApi.listInvitations(BIZ), api.get],
    ['listFamilies', () => familiesApi.listFamilies({ limit: 5 }, BIZ), api.get],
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

  it('keeps list paging params next to the header', async () => {
    await familiesApi.listFamilies({ page: 2, limit: 10 }, BIZ)
    expect(lastConfig(api.get)).toEqual({ params: { page: 2, limit: 10 }, ...H })
  })
})
