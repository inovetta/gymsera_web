import apiClient from './client'
import { ApiResponse, MemberSubscription, Payment, Invoice } from '@/types'

export interface CreateSubscriptionPayload {
  planId: string
  businessId: string
  branchId: string
  autoRenew?: boolean
}

/** NEW-429: a freeze is a request. The server decides every date rule and the allowance. */
export interface FreezeRequestPayload {
  startDate: string
  days: number
  reason: string
}

export type ReminderDays = 1 | 3 | 7

export interface FreezeRequestResult {
  status?: string
  code?: string
  duplicate?: boolean
  request?: { id: string; startDate: string; requestedDays?: number; status: string }
}

export interface RefundRequestResult {
  duplicate?: boolean
  request?: { id: string; status: string; suggestedAmount?: string; currency?: string }
}

const idempotencyHeaders = (key?: string) => (key ? { headers: { 'Idempotency-Key': key } } : undefined)

export const subscriptionsApi = {
  createSubscription: async (payload: CreateSubscriptionPayload): Promise<ApiResponse<{ subscription: MemberSubscription; payment: Payment; invoice: Invoice }>> => {
    const { data } = await apiClient.post('/subscriptions', payload)
    return data
  },

  getMySubscriptionDetail: async (id: string): Promise<ApiResponse<{ subscription: MemberSubscription; payment: Payment | null; invoice: Invoice | null }>> => {
    const { data } = await apiClient.get(`/subscriptions/${id}/detail`)
    return data
  },

  /** Sends a freeze request for staff approval (202). Nothing changes until the gym approves it. */
  requestFreeze: async (id: string, payload: FreezeRequestPayload, idempotencyKey?: string): Promise<ApiResponse<FreezeRequestResult>> => {
    const { data } = await apiClient.post(`/subscriptions/${id}/freeze`, payload, idempotencyHeaders(idempotencyKey))
    return data
  },

  withdrawFreezeRequest: async (id: string): Promise<ApiResponse<{ request: { id: string; status: string } }>> => {
    const { data } = await apiClient.post(`/subscriptions/${id}/freeze/withdraw`, {})
    return data
  },

  /**
   * Withdraws a request that is still unpaid and waiting for the gym (the server's `canWithdraw`).
   * The same route refuses a paid or active membership with `member_cancel_not_allowed`: members
   * cannot cancel any more, they ask for a refund instead.
   */
  withdrawPendingRequest: async (id: string): Promise<ApiResponse<{ subscription: MemberSubscription }>> => {
    const { data } = await apiClient.post(`/subscriptions/${id}/cancel`, {})
    return data
  },

  /** Ends the membership now and asks for the refund (existing refund flow). */
  requestRefund: async (id: string, reason?: string, idempotencyKey?: string): Promise<ApiResponse<RefundRequestResult>> => {
    const { data } = await apiClient.post(`/subscriptions/${id}/refund-request`, reason ? { reason } : {}, idempotencyHeaders(idempotencyKey))
    return data
  },

  setReminder: async (id: string, daysBefore: ReminderDays): Promise<ApiResponse<{ reminder: { daysBefore: number; remindAt?: string } | null }>> => {
    const { data } = await apiClient.put(`/subscriptions/${id}/reminder`, { daysBefore })
    return data
  },

  removeReminder: async (id: string): Promise<ApiResponse<{ reminder: null }>> => {
    const { data } = await apiClient.delete(`/subscriptions/${id}/reminder`)
    return data
  },

  /** Buy Again: the existing renewal request. It queues after the current paid period and needs the gym's approval and payment. */
  renewSubscription: async (id: string): Promise<ApiResponse<{ subscription: MemberSubscription }>> => {
    const { data } = await apiClient.post(`/subscriptions/${id}/renew`)
    return data
  },

  uploadPaymentProof: async (subscriptionId: string, file: File): Promise<ApiResponse<{ payment: Payment }>> => {
    const formData = new FormData()
    formData.append('image', file)
    const { data } = await apiClient.post(`/subscriptions/${subscriptionId}/proof`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data
  },
}
