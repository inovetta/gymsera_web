import apiClient from './client'
import { Quote } from '@/lib/pricing'
import { readServiceQuote, ServiceOffer, ServicePurchase, ServiceInvoice } from '@/lib/services'

export interface ServiceQuoteParams {
  serviceId: string
  optionId: string
  branchId: string
  quantity?: number
}

export interface ServicePurchaseResult {
  quoteId?: string
  purchase: ServicePurchase
  paymentRequired: boolean
}

export interface Pagination { page: number; limit: number; total: number }

/**
 * A route that is contracted but not built yet answers 404 (no `service_purchase_not_found` code) or 501.
 * The screen then says "not available yet" instead of an error. A 404 carrying `service_purchase_not_found`
 * is a real answer for a real route and is not treated as "not live".
 */
export function isRouteNotLive(error: unknown): boolean {
  const res = (error as { response?: { status?: number; data?: { code?: string; error?: { code?: string } } } })?.response
  if (!res) return false
  if (res.status === 501) return true
  if (res.status !== 404) return false
  const code = res.data?.error?.code || res.data?.code
  return code !== 'service_purchase_not_found'
}

export const servicesApi = {
  /** Live. Needs a signed-in member: the server authenticates this route. */
  list: async (branchId: string): Promise<{ services: ServiceOffer[]; pagination?: Pagination }> => {
    const { data } = await apiClient.get('/services', { params: { branchId } })
    return { services: data?.data?.services ?? [], pagination: data?.data?.pagination }
  },

  /** Live. The server prices; the response is read as a quote and never recomputed. */
  quote: async (params: ServiceQuoteParams): Promise<Quote> => {
    const { data } = await apiClient.post('/services/quote', params)
    return readServiceQuote(data?.data)
  },

  /** Live. Creates a PENDING purchase. One idempotency key per attempt; reuse it only to retry the same quote. */
  purchase: async (serviceId: string, body: { quoteId: string; idempotencyKey: string }): Promise<ServicePurchaseResult> => {
    const { data } = await apiClient.post(`/services/${serviceId}/purchases`, body)
    return { quoteId: data?.data?.quoteId, purchase: data?.data?.purchase, paymentRequired: data?.data?.paymentRequired !== false }
  },

  /** Live (e13f2dc): GET /me/services. */
  listMine: async (params?: { status?: string; page?: number; limit?: number }): Promise<{ purchases: ServicePurchase[]; pagination?: Pagination }> => {
    const { data } = await apiClient.get('/me/services', { params })
    return { purchases: data?.data?.purchases ?? [], pagination: data?.data?.pagination }
  },

  /** Live (e13f2dc): GET /me/services/:id. Payment and invoice are nested inside `purchase`. */
  getMine: async (purchaseId: string): Promise<{ purchase: ServicePurchase; invoice: ServiceInvoice | null }> => {
    const { data } = await apiClient.get(`/me/services/${purchaseId}`)
    const purchase = data?.data?.purchase
    return { purchase, invoice: purchase?.invoice ?? data?.data?.invoice ?? null }
  },

  // ── Still Planned (responses incomplete): kept behind this layer and mocked in tests. ──

  renewQuote: async (purchaseId: string, optionId: string): Promise<Quote> => {
    const { data } = await apiClient.post(`/me/services/${purchaseId}/renew-quote`, { optionId })
    return readServiceQuote(data?.data)
  },

  renew: async (purchaseId: string, body: { quoteId: string; idempotencyKey: string }): Promise<ServicePurchaseResult> => {
    const { data } = await apiClient.post(`/me/services/${purchaseId}/renew`, body)
    return { quoteId: data?.data?.quoteId, purchase: data?.data?.purchase, paymentRequired: data?.data?.paymentRequired !== false }
  },
}
