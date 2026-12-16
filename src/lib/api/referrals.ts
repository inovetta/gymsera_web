import apiClient from './client'
import type { ReferralOffer } from '@/lib/referral'

export interface ReferralOfferParams {
  businessId: string
  branchId: string
  pricingOptionId: string
  referralInvitationId?: string
}

export const referralsApi = {
  /** NEW-435: matches only the caller's verified email. The server answers; the browser never decides. */
  getOffer: async (params: ReferralOfferParams): Promise<ReferralOffer> => {
    const { data } = await apiClient.get('/me/referrals/offer', { params })
    const d = (data?.data ?? {}) as Partial<ReferralOffer>
    return {
      eligible: d.eligible === true,
      invitationId: typeof d.invitationId === 'string' ? d.invitationId : undefined,
      partnerDisplayName: typeof d.partnerDisplayName === 'string' ? d.partnerDisplayName : undefined,
      messageCode: typeof d.messageCode === 'string' ? d.messageCode : undefined,
    }
  },
}
