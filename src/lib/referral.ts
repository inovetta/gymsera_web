/**
 * NEW-435 (gymsera_be docs/changes/NEW-435.md §3, §7 "Web"): helpers for the invited friend.
 * The server decides eligibility and price. Nothing here reads, adds or rounds a discount.
 */

const KEY = 'gymsera_referral_invitation'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const isInvitationId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

/** Remembers the invitation from /referrals/{id} across sign-up and email verification. The id is not a secret by itself: the server binds it to the verified email. */
export function rememberInvitation(id: string): void {
  if (!isInvitationId(id) || typeof window === 'undefined') return
  try { window.localStorage.setItem(KEY, id) } catch { /* private mode: the offer is simply not carried over */ }
}

export function recalledInvitation(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const v = window.localStorage.getItem(KEY)
    return isInvitationId(v) ? v : null
  } catch { return null }
}

export function forgetInvitation(): void {
  if (typeof window === 'undefined') return
  try { window.localStorage.removeItem(KEY) } catch { /* nothing to clear */ }
}

/** GET /me/referrals/offer */
export interface ReferralOffer {
  eligible: boolean
  invitationId?: string
  /** First name plus last-name initial, as the server wrote it. */
  partnerDisplayName?: string
  messageCode?: string
}

/** `referral` on a traveller quote. */
export interface QuoteReferral {
  eligible: boolean
  invitationId?: string
  partnerDisplayName?: string
  messageCode?: string
}

/** The referral rows on a quote are the server's DISCOUNT lines marked REFERRAL. */
export const isReferralLine = (line: { type?: string; metadata?: Record<string, unknown> }): boolean =>
  line.type === 'DISCOUNT' && line.metadata?.eligibilityKind === 'REFERRAL'

/** Server codes that mean this invitation cannot be used for this purchase. The member is told generically. */
export const REFERRAL_UNAVAILABLE_CODES = [
  'referral_invitation_unavailable',
  'referral_limit_reached',
  'referral_partner_inactive',
  'referral_programme_disabled',
  'referral_member_ineligible',
  'referral_option_ineligible',
]

/** These two cannot recover for this person, so the remembered invitation is dropped. */
export const REFERRAL_DEAD_CODES = ['referral_invitation_unavailable', 'referral_member_ineligible']

export const REFERRAL_COPY = {
  offerLabel: 'Referral offer',
  unavailable: "This referral offer isn't available right now, so you are seeing the standard price.",
} as const
