import apiClient from './client'
import {
  FamilyDetail, FamilyDraft, FamilyInvitationSent, FamilyMemberRow, FamilyQuote, FamilyView, InboxInvitation, ListMeta, readFamilyQuote,
} from '@/lib/families'

export interface CheckoutResult {
  family?: FamilyView
  primarySubscription?: { id: string } | null
  payment?: { id: string; status?: string; amount?: string | number; currency?: string; method?: string; bankDetails?: Record<string, unknown> | null } | null
  /** The gym's bank or wallet details, when the server sends them with the checkout. */
  paymentDetails?: Record<string, unknown> | null
  /** NEW-434 contract: the bank instructions the server returns with the checkout (optional). */
  bankInstructions?: Record<string, unknown> | null
  invoice?: { id: string; invoiceNo?: string; totalAmount?: string | number; lines?: unknown[] } | null
  activation?: { status?: string; filledMembers?: number }
  paymentRequired?: boolean
}

/**
 * Extra safety only. The server now finds the gym itself for every traveller family route (platform link table), so the
 * calls work with no header. When a server row gave us its `organizationId` (the TENANT id, not the businessId), we send it
 * as X-Organization-Id. The server rejects (404 family_not_found) a header that does not match the family's own gym, so a
 * businessId or branchId must never be sent here, and nothing is guessed.
 */
export function gymHeader(organizationId?: string | null) {
  return organizationId ? { headers: { 'X-Organization-Id': organizationId } } : undefined
}

const readListMeta = (d: any): ListMeta => ({
  hasMore: typeof d?.hasMore === 'boolean' ? d.hasMore : undefined,
  partial: d?.partial === true,
  skippedInactiveTenantCount: Number(d?.skippedInactiveTenantCount) || 0,
  skippedUnprovisionedTenantCount: Number(d?.skippedUnprovisionedTenantCount) || 0,
})

export const familiesApi = {
  // ── Contracted routes the server branch registers (family-invitations.routes.js, family-checkout.routes.js) ──

  createDraft: async (body: { familyPlanId: string; branchId: string }, organizationId?: string): Promise<FamilyDraft> => {
    const { data } = await apiClient.post('/me/families', body, gymHeader(organizationId))
    return data?.data
  },

  /** Verified email only. Never a phone number or a user id. */
  invite: async (familyId: string, body: { slotNumber: number; email: string; relationship: string }, organizationId?: string): Promise<FamilyInvitationSent> => {
    const { data } = await apiClient.post(`/me/families/${familyId}/invitations`, body, gymHeader(organizationId))
    return data?.data
  },

  removeInvitation: async (familyId: string, invitationId: string, organizationId?: string): Promise<{ state: string }> => {
    const { data } = await apiClient.delete(`/me/families/${familyId}/invitations/${invitationId}`, gymHeader(organizationId))
    return data?.data
  },

  listInvitations: async (organizationId?: string): Promise<InboxInvitation[]> => (await familiesApi.listInvitationsPage(organizationId)).invitations,

  /** The inbox with the server's list notes (partial, skipped gym counts). */
  listInvitationsPage: async (organizationId?: string, params?: { page?: number; limit?: number }): Promise<{ invitations: InboxInvitation[]; pagination?: { total: number; page: number; limit: number; totalPages: number } } & ListMeta> => {
    const { data } = await apiClient.get('/me/family-invitations', { ...(params ? { params } : {}), ...gymHeader(organizationId) })
    return { invitations: data?.data?.invitations ?? [], pagination: data?.pagination ?? data?.data?.pagination, ...readListMeta(data?.data) }
  },

  accept: async (invitationId: string, organizationId?: string): Promise<{ familyId: string; familyMemberId?: string; state: string }> => {
    const { data } = await apiClient.post(`/me/family-invitations/${invitationId}/accept`, {}, gymHeader(organizationId))
    return data?.data
  },

  decline: async (invitationId: string, organizationId?: string): Promise<{ state: string }> => {
    const { data } = await apiClient.post(`/me/family-invitations/${invitationId}/decline`, {}, gymHeader(organizationId))
    return data?.data
  },

  /** The server binds the complete roster and prices it. Client user ids and rosters are never sent. */
  quote: async (body: { familyId: string; pricingOptionId: string }, organizationId?: string): Promise<FamilyQuote> => {
    const { data } = await apiClient.post('/families/quote', body, gymHeader(organizationId))
    return readFamilyQuote(data?.data)
  },

  checkout: async (body: { familyId: string; quoteId: string; idempotencyKey: string }, organizationId?: string): Promise<CheckoutResult> => {
    const { data } = await apiClient.post('/families', body, gymHeader(organizationId))
    return data?.data
  },

  // ── Live (c51fa82): payer reads and the member QR ──

  /** Every family where the caller is the payer or an accepted member, any state, newest first. */
  listFamilies: async (params?: { page?: number; limit?: number }, organizationId?: string): Promise<{ families: FamilyView[]; pagination?: { total: number; page: number; limit: number; totalPages: number } } & ListMeta> => {
    const { data } = await apiClient.get('/me/families', { ...(params ? { params } : {}), ...gymHeader(organizationId) })
    const rows = (data?.data?.families ?? []) as FamilyView[]
    return { families: rows.map((f) => ({ ...f, id: f.id ?? f.familyId })), pagination: data?.pagination ?? data?.data?.pagination, ...readListMeta(data?.data) }
  },

  getFamily: async (familyId: string, organizationId?: string): Promise<FamilyDetail> => {
    const { data } = await apiClient.get(`/me/families/${familyId}`, gymHeader(organizationId))
    const family = data?.data?.family as FamilyView
    return { family, members: (data?.data?.members ?? []) as FamilyMemberRow[], allowedActions: family?.allowedActions ?? data?.data?.allowedActions }
  },

  getQr: async (familyId: string, memberId: string, organizationId?: string): Promise<{ memberId?: string; memberName?: string; qrToken?: string; qrCode?: string; expiresIn?: number }> => {
    const { data } = await apiClient.get(`/me/families/${familyId}/members/${memberId}/qr`, gymHeader(organizationId))
    return data?.data
  },

  /** Live (ec1c03c): body {reason} (10-500 chars); 200 {familyId,state:"CANCELLED"}; 403 member_cancel_not_allowed once the payment is collected. */
  cancel: async (familyId: string, reason: string, organizationId?: string): Promise<{ familyId?: string; state?: string }> => {
    const { data } = await apiClient.post(`/me/families/${familyId}/cancel`, { reason }, gymHeader(organizationId))
    return data?.data
  },
}
