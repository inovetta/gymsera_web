import apiClient from './client'
import {
  FamilyDetail, FamilyDraft, FamilyInvitationSent, FamilyMemberRow, FamilyQuote, FamilyView, InboxInvitation, readFamilyQuote,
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
 * The gym the family call is about. The server selects the gym from X-Organization-Id for every traveller family route
 * (a traveller with no membership there has no other way to name it). Sent only when the id is known; never guessed.
 */
export function gymHeader(businessId?: string | null) {
  return businessId ? { headers: { 'X-Organization-Id': businessId } } : undefined
}

export const familiesApi = {
  // ── Contracted routes the server branch registers (family-invitations.routes.js, family-checkout.routes.js) ──

  createDraft: async (body: { familyPlanId: string; branchId: string }, businessId?: string): Promise<FamilyDraft> => {
    const { data } = await apiClient.post('/me/families', body, gymHeader(businessId))
    return data?.data
  },

  /** Verified email only. Never a phone number or a user id. */
  invite: async (familyId: string, body: { slotNumber: number; email: string; relationship: string }, businessId?: string): Promise<FamilyInvitationSent> => {
    const { data } = await apiClient.post(`/me/families/${familyId}/invitations`, body, gymHeader(businessId))
    return data?.data
  },

  removeInvitation: async (familyId: string, invitationId: string, businessId?: string): Promise<{ state: string }> => {
    const { data } = await apiClient.delete(`/me/families/${familyId}/invitations/${invitationId}`, gymHeader(businessId))
    return data?.data
  },

  listInvitations: async (businessId?: string): Promise<InboxInvitation[]> => {
    const { data } = await apiClient.get('/me/family-invitations', gymHeader(businessId))
    return data?.data?.invitations ?? []
  },

  accept: async (invitationId: string, businessId?: string): Promise<{ familyId: string; familyMemberId?: string; state: string }> => {
    const { data } = await apiClient.post(`/me/family-invitations/${invitationId}/accept`, {}, gymHeader(businessId))
    return data?.data
  },

  decline: async (invitationId: string, businessId?: string): Promise<{ state: string }> => {
    const { data } = await apiClient.post(`/me/family-invitations/${invitationId}/decline`, {}, gymHeader(businessId))
    return data?.data
  },

  /** The server binds the complete roster and prices it. Client user ids and rosters are never sent. */
  quote: async (body: { familyId: string; pricingOptionId: string }, businessId?: string): Promise<FamilyQuote> => {
    const { data } = await apiClient.post('/families/quote', body, gymHeader(businessId))
    return readFamilyQuote(data?.data)
  },

  checkout: async (body: { familyId: string; quoteId: string; idempotencyKey: string }, businessId?: string): Promise<CheckoutResult> => {
    const { data } = await apiClient.post('/families', body, gymHeader(businessId))
    return data?.data
  },

  // ── Live (c51fa82): payer reads and the member QR ──

  /** Every family where the caller is the payer or an accepted member, any state, newest first. */
  listFamilies: async (params?: { page?: number; limit?: number }, businessId?: string): Promise<{ families: FamilyView[]; pagination?: { total: number; page: number; limit: number; totalPages: number } }> => {
    const { data } = await apiClient.get('/me/families', { ...(params ? { params } : {}), ...gymHeader(businessId) })
    const rows = (data?.data?.families ?? []) as FamilyView[]
    return { families: rows.map((f) => ({ ...f, id: f.id ?? f.familyId })), pagination: data?.pagination ?? data?.data?.pagination }
  },

  getFamily: async (familyId: string, businessId?: string): Promise<FamilyDetail> => {
    const { data } = await apiClient.get(`/me/families/${familyId}`, gymHeader(businessId))
    const family = data?.data?.family as FamilyView
    return { family, members: (data?.data?.members ?? []) as FamilyMemberRow[], allowedActions: family?.allowedActions ?? data?.data?.allowedActions }
  },

  getQr: async (familyId: string, memberId: string, businessId?: string): Promise<{ memberId?: string; memberName?: string; qrToken?: string; qrCode?: string; expiresIn?: number }> => {
    const { data } = await apiClient.get(`/me/families/${familyId}/members/${memberId}/qr`, gymHeader(businessId))
    return data?.data
  },

  /** Live (ec1c03c): body {reason} (10-500 chars); 200 {familyId,state:"CANCELLED"}; 403 member_cancel_not_allowed once the payment is collected. */
  cancel: async (familyId: string, reason: string, businessId?: string): Promise<{ familyId?: string; state?: string }> => {
    const { data } = await apiClient.post(`/me/families/${familyId}/cancel`, { reason }, gymHeader(businessId))
    return data?.data
  },
}
