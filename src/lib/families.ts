import { Quote, readQuote, QuoteLine, priceText } from '@/lib/pricing'
import { FamilyPlanInfo, MembershipPlan, PricingOption } from '@/types'

/**
 * NEW-434 (gymsera_be docs/changes/NEW-434.md): family membership, the traveller side. The server owns every price,
 * line, total, slot state and entitlement. Nothing here adds, subtracts, multiplies or rounds money, and a family
 * is never identified by phone or user id: invitations go to a verified email.
 */

export type Locale = 'en' | 'ur' | 'ar'

/** Family options a card may offer: active, FAMILY, and carrying the server's family plan. */
export function familyOptions(plan: MembershipPlan): PricingOption[] {
  return (plan.pricingOptions ?? []).filter(
    (o) => (!o.status || o.status === 'ACTIVE') && o.membershipType === 'FAMILY' && !!o.familyPlan?.id
  )
}

/** "up to 4 members", or "2 to 4 members" when the plan has a smaller minimum. Sizes are the server's. */
export function sizeText(fp: FamilyPlanInfo, locale: Locale = 'en'): string {
  const max = fp.maxMembers ?? fp.capacity
  const min = fp.minMembers ?? max
  return min < max ? priceText('sizeRange', locale, { min: String(min), max: String(max) }) : priceText('sizeOne', locale, { max: String(max) })
}

// ── Slots, invitations and families ──

export type SlotState = 'INVITED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'DESK_CONSENTED' | 'ACTIVE' | 'REMOVED' | 'REPLACED' | string

export interface FamilyDraft {
  familyId: string
  state: string
  businessId?: string
  branchId?: string
  primaryMember?: { familyMemberId: string; slotNumber: number; state: string }
}

export interface FamilyInvitationSent { invitationId: string; familyId?: string; state: string; expiresAt: string; businessId?: string | null; branchId?: string }

/** GET /me/family-invitations rows (server d0f05c46): id, familyId, state, expiresAt, createdAt, payerName, planName, branchName, organizationId, businessId, branchId. */
export interface InboxInvitation { id: string; familyId?: string; state: string; expiresAt: string; createdAt?: string; payerName?: string; planName?: string; branchName?: string; organizationId?: string; businessId?: string; branchId?: string }

/** Set on both list responses (server 338c6111): partial is true when some gyms or rows could not be loaded. */
export interface ListMeta { /** Another page exists after this one. Paging uses this and nextCursor, never `partial`. */ hasMore?: boolean; /** Opaque keyset cursor for the next page (server 05dd75c3); absent on an older server. */ nextCursor?: string | null; /** True: `total` is only a lower bound. */ totalCapped?: boolean; total?: number; /** True only when a gym was skipped. */ partial?: boolean; skippedInactiveTenantCount?: number; skippedUnprovisionedTenantCount?: number }

export interface ActionFlag { allowed: boolean; reasonCode?: string | null }

export interface FamilyMemberRow {
  familyMemberId: string
  /** Draft slot members: the pending invitation (to remove it) and a masked email the server wrote. */
  invitationId?: string | null
  emailMasked?: string | null
  memberSubscriptionId?: string | null
  userId?: string
  displayName?: string
  relationship?: string
  state: SlotState
  status?: string
  branchId?: string
  /** A non-payer's own row carries the gym branch name (server 2c3bef9f). */
  branchName?: string
  slotNumber?: number
  allowedActions?: Partial<Record<'qr' | 'remove' | 'invite', ActionFlag>>
}

/** GET /me/families lists unpaid drafts as {familyId,state,isDraft,branchId,businessId,familyPlanId,membershipPlanId,pricingOptionId,memberCount,createdAt,allowedActions}. GET /me/families/:id returns {id,state,planName,...}. `id` is filled from `familyId`. */
export interface FamilyView {
  id?: string
  familyId?: string
  state: string
  isDraft?: boolean
  planName?: string
  branchName?: string
  primaryName?: string
  role?: 'PAYER' | 'MEMBER' | string
  /** The caller's own roster id in this family (null when they have no row). The only id used for the caller's own QR. */
  myFamilyMemberId?: string | null
  branchId?: string
  businessId?: string
  /** The tenant (gym database) id. The only value that may go in X-Organization-Id. */
  organizationId?: string
  familyPlanId?: string
  membershipPlanId?: string
  pricingOptionId?: string
  primarySubscriptionId?: string | null
  paymentId?: string | null
  invoiceId?: string | null
  memberCount?: number
  createdAt?: string
  allowedActions?: Partial<Record<'invite' | 'cancel' | 'activate' | 'qr', ActionFlag>>
  [k: string]: unknown
}

export interface FamilyDetail { family: FamilyView; members: FamilyMemberRow[]; allowedActions?: Partial<Record<'invite' | 'cancel' | 'activate', ActionFlag>> }

export interface FamilyQuoteLine extends QuoteLine { memberId?: string; memberName?: string; slotNumber?: number }

export interface FamilyQuote extends Quote {
  memberCount: number | null
  activation: { requiredMembers?: number; minimumMembers?: number; maximumMembers?: number; filledMembers?: number; canActivate?: boolean } | null
}

type Raw = Record<string, unknown>

/** Reads POST /families/quote. The NEW-432 quote reader keeps lines[], taxLine (null = no tax row) and the total as sent. */
export function readFamilyQuote(raw: unknown): FamilyQuote {
  const q = (raw ?? {}) as Raw
  const base = readQuote(q)
  return {
    ...base,
    memberCount: typeof q.memberCount === 'number' ? q.memberCount : null,
    activation: q.activation && typeof q.activation === 'object' ? (q.activation as FamilyQuote['activation']) : null,
  }
}

export interface NotReadySlot { slotNumber: number; state: string }

/** 409 family_members_not_ready lists the slots that block the quote. Read from the places an envelope may carry them. */
export function notReadySlots(error: unknown): NotReadySlot[] | null {
  const data = (error as { response?: { data?: Raw } })?.response?.data
  const code = (data?.error as Raw | undefined)?.code ?? data?.code
  if (code !== 'family_members_not_ready') return null
  const details = (data?.error as Raw | undefined)?.details as Raw | undefined
  const list = (details?.slots ?? (data?.error as Raw | undefined)?.slots ?? data?.slots) as unknown
  if (!Array.isArray(list)) return []
  return list
    .filter((s): s is Raw => !!s && typeof s === 'object')
    .map((s) => ({ slotNumber: Number(s.slotNumber), state: String(s.state ?? '') }))
    .filter((s) => Number.isFinite(s.slotNumber))
}

export function newKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `fam-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

export const RELATIONSHIPS = ['SPOUSE', 'CHILD', 'PARENT', 'SIBLING', 'OTHER'] as const

// ── Copy: the same { en, ur, ar } table shape as src/lib/api/error-copy.ts. ur and ar NEED NATIVE-SPEAKER REVIEW. ──

type Entry = Record<Locale, string>
export const FAMILY_COPY = {
  planTitle: { en: 'Family plan', ur: 'فیملی پلان', ar: 'خطة العائلة' },
  startFamily: { en: 'Start a family plan', ur: 'فیملی پلان شروع کریں', ar: 'ابدأ خطة العائلة' },
  priceRules: { en: 'The price depends on how many people join. You see the exact total before you pay.', ur: 'قیمت اس بات پر منحصر ہے کہ کتنے افراد شامل ہوتے ہیں۔ ادائیگی سے پہلے آپ کو کل رقم نظر آئے گی۔', ar: 'يعتمد السعر على عدد الأشخاص المنضمين. سترى المبلغ الإجمالي بالضبط قبل الدفع.' },
  myFamily: { en: 'My family', ur: 'میرا خاندان', ar: 'عائلتي' },
  familyInvitations: { en: 'Family invitations', ur: 'فیملی دعوت نامے', ar: 'دعوات العائلة' },
  step1: { en: 'Create your family', ur: 'اپنا خاندان بنائیں', ar: 'أنشئ عائلتك' },
  create: { en: 'Create family', ur: 'فیملی بنائیں', ar: 'إنشاء العائلة' },
  createHint: { en: 'You are the payer and take slot 1. Next you invite the others by their verified email.', ur: 'آپ ادائیگی کرنے والے ہیں اور سلاٹ 1 آپ کا ہے۔ اگلے مرحلے میں دوسروں کو ان کی تصدیق شدہ ای میل پر مدعو کریں۔', ar: 'أنت الدافع وتشغل الخانة 1. بعد ذلك تدعو الآخرين عبر بريدهم الإلكتروني الموثّق.' },
  slot: { en: 'Slot', ur: 'سلاٹ', ar: 'الخانة' },
  you: { en: 'You (payer)', ur: 'آپ (ادائیگی کرنے والے)', ar: 'أنت (الدافع)' },
  emailLabel: { en: 'Verified email', ur: 'تصدیق شدہ ای میل', ar: 'البريد الإلكتروني الموثّق' },
  relationship: { en: 'Relationship', ur: 'رشتہ', ar: 'صلة القرابة' },
  invite: { en: 'Send invitation', ur: 'دعوت بھیجیں', ar: 'إرسال الدعوة' },
  inviteHint: { en: 'Invitations go to an email address the person has verified on GymsEra. They expire after 7 days.', ur: 'دعوت اس ای میل پر جاتی ہے جو شخص نے جمز ایرا پر تصدیق کی ہو۔ یہ 7 دن بعد ختم ہو جاتی ہے۔', ar: 'تُرسل الدعوات إلى بريد إلكتروني وثّقه الشخص في GymsEra. وتنتهي بعد 7 أيام.' },
  invited: { en: 'Invitation sent', ur: 'دعوت بھیج دی گئی', ar: 'تم إرسال الدعوة' },
  removeInvite: { en: 'Remove invitation', ur: 'دعوت ہٹائیں', ar: 'إزالة الدعوة' },
  quoteTitle: { en: 'Review the price', ur: 'قیمت کا جائزہ لیں', ar: 'راجع السعر' },
  getQuote: { en: 'See the price', ur: 'قیمت دیکھیں', ar: 'عرض السعر' },
  confirm: { en: 'Confirm and continue', ur: 'تصدیق کریں اور جاری رکھیں', ar: 'تأكيد والمتابعة' },
  confirmNew: { en: 'Confirm new price', ur: 'نئی قیمت کی تصدیق کریں', ar: 'تأكيد السعر الجديد' },
  notReadyTitle: { en: 'Some people have not accepted yet', ur: 'کچھ افراد نے ابھی قبول نہیں کیا', ar: 'لم يقبل بعض الأشخاص بعد' },
  slotInvited: { en: 'waiting for them to accept', ur: 'ان کے قبول کرنے کا انتظار ہے', ar: 'بانتظار قبولهم' },
  slotDeclined: { en: 'declined. Remove it and invite someone else', ur: 'مسترد کر دیا۔ اسے ہٹا کر کسی اور کو مدعو کریں', ar: 'تم الرفض. أزلها وادعُ شخصًا آخر' },
  slotExpired: { en: 'invitation expired. Remove it and invite again', ur: 'دعوت ختم ہو گئی۔ اسے ہٹا کر دوبارہ مدعو کریں', ar: 'انتهت الدعوة. أزلها وادعُ مرة أخرى' },
  slotOther: { en: 'not ready yet', ur: 'ابھی تیار نہیں', ar: 'ليست جاهزة بعد' },
  accepted: { en: 'Accepted', ur: 'قبول کر لیا', ar: 'مقبولة' },
  doneTitle: { en: 'Family created', ur: 'فیملی بن گئی', ar: 'تم إنشاء العائلة' },
  doneBody: { en: 'Your family is waiting for payment. Everyone is activated together once the gym confirms your single payment.', ur: 'آپ کی فیملی ادائیگی کی منتظر ہے۔ جم آپ کی ایک ادائیگی کی تصدیق کرے تو سب ایک ساتھ فعال ہو جاتے ہیں۔', ar: 'عائلتك بانتظار الدفع. يتم تفعيل الجميع معًا بعد أن يؤكد النادي دفعتك الواحدة.' },
  payTitle: { en: 'Pay for your family', ur: 'اپنی فیملی کی ادائیگی کریں', ar: 'ادفع لعائلتك' },
  payMethod: { en: 'Payment method', ur: 'ادائیگی کا طریقہ', ar: 'طريقة الدفع' },
  payBank: { en: 'Transfer the amount to the account below, then upload your receipt.', ur: 'رقم نیچے دیے گئے اکاؤنٹ میں منتقل کریں، پھر اپنی رسید اپ لوڈ کریں۔', ar: 'حوّل المبلغ إلى الحساب أدناه، ثم ارفع إيصالك.' },
  payAtGym: { en: "Pay the gym directly. The host confirms your family's plan.", ur: 'جم کو براہ راست ادائیگی کریں۔ میزبان آپ کی فیملی کے پلان کی تصدیق کرتا ہے۔', ar: 'ادفع للنادي مباشرة. يؤكد المضيف خطة عائلتك.' },
  chooseReceipt: { en: 'Choose receipt image', ur: 'رسید کی تصویر منتخب کریں', ar: 'اختر صورة الإيصال' },
  sendReceipt: { en: "I've paid, upload receipt", ur: 'میں نے ادائیگی کر دی، رسید اپ لوڈ کریں', ar: 'لقد دفعت، ارفع الإيصال' },
  receiptSent: { en: 'Receipt sent. The host is checking your transfer.', ur: 'رسید بھیج دی گئی۔ میزبان آپ کی منتقلی چیک کر رہا ہے۔', ar: 'تم إرسال الإيصال. يتحقق المضيف من تحويلك.' },
  viewPayments: { en: 'View my payments', ur: 'میری ادائیگیاں دیکھیں', ar: 'عرض مدفوعاتي' },
  rolePayer: { en: 'You pay', ur: 'آپ ادائیگی کرتے ہیں', ar: 'أنت الدافع' },
  roleMember: { en: 'Member', ur: 'رکن', ar: 'عضو' },
  payerIs: { en: 'Payer', ur: 'ادائیگی کنندہ', ar: 'الدافع' },
  prevPage: { en: 'Previous', ur: 'پچھلا', ar: 'السابق' },
  nextPage: { en: 'Next', ur: 'اگلا', ar: 'التالي' },
  // Server 338c6111. Machine-drafted ur/ar: native review needed.
  // Server 05dd75c3. Machine-drafted ur/ar: native review needed.
  listReloaded: { en: 'Your list changed, so it was reloaded from the start.', ur: 'آپ کی فہرست تبدیل ہو گئی، اس لیے اسے شروع سے دوبارہ لوڈ کیا گیا۔', ar: 'تغيّرت قائمتك، لذلك أُعيد تحميلها من البداية.' },
  showMore: { en: 'Show more', ur: 'مزید دکھائیں', ar: 'عرض المزيد' },
  listCountOf: { en: 'Showing {shown} of {total}', ur: '{total} میں سے {shown} دکھائے جا رہے ہیں', ar: 'عرض {shown} من {total}' },
  listCountShown: { en: 'Showing {shown}', ur: '{shown} دکھائے جا رہے ہیں', ar: 'عرض {shown}' },
  familyLeft: { en: 'You are no longer part of this family plan.', ur: 'اب آپ اس فیملی پلان کا حصہ نہیں ہیں۔', ar: 'لم تعد جزءاً من خطة العائلة هذه.' },
  listPartial: { en: 'Some gyms could not be loaded, so this list may be incomplete. Try again in a moment.', ur: 'کچھ جمز لوڈ نہیں ہو سکے، اس لیے یہ فہرست نامکمل ہو سکتی ہے۔ تھوڑی دیر بعد دوبارہ کوشش کریں۔', ar: 'تعذّر تحميل بعض النوادي، لذا قد تكون هذه القائمة غير مكتملة. حاول مجدداً بعد قليل.' },
  memberViewHint: { en: 'You are a member of this family plan.', ur: 'آپ اس فیملی پلان کے رکن ہیں۔', ar: 'أنت عضو في خطة العائلة هذه.' },
  memberQrUnavailable: { en: 'Your QR code is not available here yet.', ur: 'آپ کا کیو آر کوڈ ابھی یہاں دستیاب نہیں ہے۔', ar: 'رمز QR الخاص بك غير متاح هنا بعد.' },
  qrReason_member_not_active: { en: 'Your QR code works once your own membership is active.', ur: 'آپ کا کیو آر کوڈ آپ کی اپنی رکنیت فعال ہونے پر کام کرتا ہے۔', ar: 'يعمل رمز QR الخاص بك عندما تصبح عضويتك نشطة.' },
  qrReason_member_frozen: { en: 'Your membership is frozen, so your QR code is not available.', ur: 'آپ کی رکنیت منجمد ہے، اس لیے آپ کا کیو آر کوڈ دستیاب نہیں ہے۔', ar: 'عضويتك مجمدة، لذلك رمز QR الخاص بك غير متاح.' },
  qrReason_family_member_not_found: { en: 'You are not on this family plan, so there is no QR code to show.', ur: 'آپ اس فیملی پلان میں شامل نہیں ہیں، اس لیے دکھانے کے لیے کوئی کیو آر کوڈ نہیں ہے۔', ar: 'أنت لست ضمن خطة العائلة هذه، لذلك لا يوجد رمز QR لعرضه.' },
  draft: { en: 'Draft', ur: 'مسودہ', ar: 'مسودة' },
  notAvailable: { en: 'This part of family plans is not available yet.', ur: 'فیملی پلانز کا یہ حصہ ابھی دستیاب نہیں ہے۔', ar: 'هذا الجزء من خطط العائلة غير متاح بعد.' },
  members: { en: 'Members', ur: 'اراکین', ar: 'الأعضاء' },
  showQr: { en: 'Show QR', ur: 'کیو آر دکھائیں', ar: 'عرض رمز QR' },
  cancelFamily: { en: 'Cancel family', ur: 'فیملی منسوخ کریں', ar: 'إلغاء العائلة' },
  cancelMin: { en: 'Please give a reason of at least 10 characters.', ur: 'براہ کرم کم از کم 10 حروف کی وجہ لکھیں۔', ar: 'يرجى كتابة سبب لا يقل عن 10 أحرف.' },
  cancelReason: { en: 'Reason', ur: 'وجہ', ar: 'السبب' },
  cancelWarn: { en: 'This cancels the whole family and every member’s membership. Refunds, if any, are decided by the gym.', ur: 'اس سے پوری فیملی اور ہر رکن کی رکنیت منسوخ ہو جاتی ہے۔ رقم کی واپسی کا فیصلہ جم کرتا ہے۔', ar: 'يؤدي هذا إلى إلغاء العائلة كلها واشتراك كل عضو. ويقرر النادي أي استرداد.' },
  confirmCancel: { en: 'Cancel the family', ur: 'فیملی منسوخ کریں', ar: 'إلغاء العائلة' },
  keep: { en: 'Keep it', ur: 'رہنے دیں', ar: 'إبقاؤها' },
  inviteTitle: { en: 'You are invited to a family plan', ur: 'آپ کو فیملی پلان میں مدعو کیا گیا ہے', ar: 'تمت دعوتك إلى خطة عائلية' },
  invitedBy: { en: 'Invited by', ur: 'مدعو کرنے والا', ar: 'الداعي' },
  accept: { en: 'Accept', ur: 'قبول کریں', ar: 'قبول' },
  decline: { en: 'Decline', ur: 'مسترد کریں', ar: 'رفض' },
  acceptedBody: { en: 'You have joined. Your membership starts when the payer’s payment is confirmed.', ur: 'آپ شامل ہو گئے۔ ادائیگی کرنے والے کی ادائیگی کی تصدیق پر آپ کی رکنیت شروع ہوگی۔', ar: 'لقد انضممت. يبدأ اشتراكك عند تأكيد دفعة الدافع.' },
  declinedBody: { en: 'You declined this invitation.', ur: 'آپ نے یہ دعوت مسترد کر دی۔', ar: 'لقد رفضت هذه الدعوة.' },
  noInvitations: { en: 'No family invitations right now.', ur: 'اس وقت کوئی فیملی دعوت نامہ نہیں ہے۔', ar: 'لا توجد دعوات عائلية حاليًا.' },
  invitationGone: { en: 'This invitation is no longer available.', ur: 'یہ دعوت اب دستیاب نہیں ہے۔', ar: 'هذه الدعوة لم تعد متاحة.' },
  expires: { en: 'Expires', ur: 'ختم ہونے کی تاریخ', ar: 'تنتهي في' },
} as const satisfies Record<string, Entry>

export type FamilyKey = keyof typeof FAMILY_COPY
export const famText = (key: FamilyKey, locale: Locale = 'en'): string => FAMILY_COPY[key][locale] || FAMILY_COPY[key].en

export function slotStateText(state: string, locale: Locale = 'en'): string {
  if (state === 'INVITED') return famText('slotInvited', locale)
  if (state === 'DECLINED') return famText('slotDeclined', locale)
  if (state === 'EXPIRED') return famText('slotExpired', locale)
  return famText('slotOther', locale)
}

/**
 * Page address of one family. The server's rows and deep links carry `businessId` and `branchId`; they are added when present
 * and left out when not (the page and the server work without them). organizationId is never put in an address.
 */
export function familyHref(ref: { id?: string; familyId?: string; businessId?: string | null; branchId?: string | null }): string {
  const id = ref.id ?? ref.familyId ?? ''
  const q = new URLSearchParams()
  if (ref.businessId) q.set('businessId', ref.businessId)
  if (ref.branchId) q.set('branchId', ref.branchId)
  const qs = q.toString()
  return `/traveler/families/${id}${qs ? `?${qs}` : ''}`
}

/** The list count line: an exact total only when the server says it is exact (totalCapped is false); otherwise just what is shown. */
export function listCountText(shown: number, total: number | undefined, totalCapped: boolean | undefined, locale: Locale = 'en'): string {
  const exact = typeof total === 'number' && totalCapped !== true && total >= shown
  return FAMILY_COPY[exact ? 'listCountOf' : 'listCountShown'][locale].replace('{shown}', String(shown)).replace('{total}', String(total ?? ''))
}
