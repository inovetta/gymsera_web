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

export const familiesApi = {
  // ── Contracted routes the server branch registers (family-invitations.routes.js, family-checkout.routes.js) ──

  createDraft: async (body: { familyPlanId: string; branchId: string }): Promise<FamilyDraft> => {
    const { data } = await apiClient.post('/me/families', body)
    return data?.data
  },

  /** Verified email only. Never a phone number or a user id. */
  invite: async (familyId: string, body: { slotNumber: number; email: string; relationship: string }): Promise<FamilyInvitationSent> => {
    const { data } = await apiClient.post(`/me/families/${familyId}/invitations`, body)
    return data?.data
  },

  removeInvitation: async (familyId: string, invitationId: string): Promise<{ state: string }> => {
    const { data } = await apiClient.delete(`/me/families/${familyId}/invitations/${invitationId}`)
    return data?.data
  },

  listInvitations: async (): Promise<InboxInvitation[]> => {
    const { data } = await apiClient.get('/me/family-invitations')
    return data?.data?.invitations ?? []
  },

  accept: async (invitationId: string): Promise<{ familyId: string; familyMemberId?: string; state: string }> => {
    const { data } = await apiClient.post(`/me/family-invitations/${invitationId}/accept`, {})
    return data?.data
  },

  decline: async (invitationId: string): Promise<{ state: string }> => {
    const { data } = await apiClient.post(`/me/family-invitations/${invitationId}/decline`, {})
    return data?.data
  },

  /** The server binds the complete roster and prices it. Client user ids and rosters are never sent. */
  quote: async (body: { familyId: string; pricingOptionId: string }): Promise<FamilyQuote> => {
    const { data } = await apiClient.post('/families/quote', body)
    return readFamilyQuote(data?.data)
  },

  checkout: async (body: { familyId: string; quoteId: string; idempotencyKey: string }): Promise<CheckoutResult> => {
    const { data } = await apiClient.post('/families', body)
    return data?.data
  },

  // ── Live (c51fa82): payer reads and the member QR ──

  /** Every family where the caller is the payer or an accepted member, any state, newest first. */
  listFamilies: async (params?: { page?: number; limit?: number }): Promise<{ families: FamilyView[]; pagination?: { total: number; page: number; limit: number; totalPages: number } }> => {
    const { data } = await apiClient.get('/me/families', params ? { params } : undefined)
    const rows = (data?.data?.families ?? []) as FamilyView[]
    return { families: rows.map((f) => ({ ...f, id: f.id ?? f.familyId })), pagination: data?.pagination ?? data?.data?.pagination }
  },

  getFamily: async (familyId: string): Promise<FamilyDetail> => {
    const { data } = await apiClient.get(`/me/families/${familyId}`)
    const family = data?.data?.family as FamilyView
    return { family, members: (data?.data?.members ?? []) as FamilyMemberRow[], allowedActions: family?.allowedActions ?? data?.data?.allowedActions }
  },

  getQr: async (familyId: string, memberId: string): Promise<{ memberId?: string; memberName?: string; qrToken?: string; qrCode?: string; expiresIn?: number }> => {
    const { data } = await apiClient.get(`/me/families/${familyId}/members/${memberId}/qr`)
    return data?.data
  },

  /** Live (ec1c03c): body {reason} (10-500 chars); 200 {familyId,state:"CANCELLED"}; 403 member_cancel_not_allowed once the payment is collected. */
  cancel: async (familyId: string, reason: string): Promise<{ familyId?: string; state?: string }> => {
    const { data } = await apiClient.post(`/me/families/${familyId}/cancel`, { reason })
    return data?.data
  },
}
