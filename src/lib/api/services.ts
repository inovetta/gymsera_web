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

  /** Live (52e7c3f): body {optionId}; same quote fields as /services/quote plus purchaseId. */
  renewQuote: async (purchaseId: string, optionId: string): Promise<Quote> => {
    const { data } = await apiClient.post(`/me/services/${purchaseId}/renew-quote`, { optionId })
    return readServiceQuote(data?.data)
  },

  /** Live (52e7c3f): body {quoteId, idempotencyKey}; returns {quoteId, purchase, payment, invoice, paymentRequired}. */
  renew: async (purchaseId: string, body: { quoteId: string; idempotencyKey: string }): Promise<ServicePurchaseResult> => {
    const { data } = await apiClient.post(`/me/services/${purchaseId}/renew`, body)
    return { quoteId: data?.data?.quoteId, purchase: data?.data?.purchase, paymentRequired: data?.data?.paymentRequired !== false }
  },
}
