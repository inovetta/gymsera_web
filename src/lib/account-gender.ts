/**
 * Account-level gender (gymsera_be docs/changes/ACCOUNT-GENDER.md, PR #286).
 * The traveller's gender is stored once on the account and the server decides plan eligibility everywhere.
 * The website only explains the three answers it can get and where to fix them; it never decides who may buy.
 *
 *   409 profile_gender_required   the plan is for men or women and the account has no gender
 *   409 plan_audience_mismatch    the (known) gender does not match the plan's audience
 *   503 gender_lookup_unavailable the server could not look the gender up right now: retry
 *
 * ur / ar are machine drafts and need a native-speaker review (listed in the change notes).
 */
export type GenderLocale = 'en' | 'ur' | 'ar'
export type GenderIssueCode = 'profile_gender_required' | 'plan_audience_mismatch' | 'gender_lookup_unavailable'
/** Where the problem was met: it changes the wording only. */
export type GenderContext = 'buy' | 'renew' | 'family'

export const GENDER_ISSUE_CODES: GenderIssueCode[] = ['profile_gender_required', 'plan_audience_mismatch', 'gender_lookup_unavailable']

export const isGenderIssueCode = (code: string | null | undefined): code is GenderIssueCode =>
  !!code && (GENDER_ISSUE_CODES as string[]).includes(code)

export const ACCOUNT_GENDER_COPY = {
  requiredTitle: {
    en: 'Set your gender to continue',
    ur: 'جاری رکھنے کے لیے اپنی جنس درج کریں',
    ar: 'حدّد جنسك للمتابعة',
  },
  requiredBody: {
    en: 'This plan is for women or men only, so we need the gender saved on your account. Add it once and it is used at every gym.',
    ur: 'یہ پلان صرف خواتین یا صرف مردوں کے لیے ہے، اس لیے آپ کے اکاؤنٹ میں محفوظ جنس درکار ہے۔ اسے ایک بار درج کریں، یہ ہر جم میں استعمال ہوگی۔',
    ar: 'هذه الخطة مخصصة للنساء فقط أو للرجال فقط، لذلك نحتاج إلى الجنس المحفوظ في حسابك. أضفه مرة واحدة وسيُستخدم في كل الصالات.',
  },
  requiredBodyFamily: {
    en: 'This plan is for women or men only, so every person in the family needs their own gender saved on their own account. Set yours in your profile; people you invited set theirs in their own profile.',
    ur: 'یہ پلان صرف خواتین یا صرف مردوں کے لیے ہے، اس لیے خاندان کے ہر فرد کی جنس اس کے اپنے اکاؤنٹ میں محفوظ ہونا ضروری ہے۔ اپنی جنس اپنی پروفائل میں درج کریں؛ جن کو آپ نے مدعو کیا وہ اپنی پروفائل میں درج کریں گے۔',
    ar: 'هذه الخطة مخصصة للنساء فقط أو للرجال فقط، لذلك يحتاج كل فرد في العائلة إلى جنسه المحفوظ في حسابه. حدّد جنسك في ملفك الشخصي، ومن دعوتهم يحدّدون جنسهم في ملفاتهم.',
  },
  requiredAction: {
    en: 'Set gender in my profile',
    ur: 'میری پروفائل میں جنس درج کریں',
    ar: 'تحديد الجنس في ملفي الشخصي',
  },
  requiredReturnHint: {
    en: 'After you save, you come straight back here.',
    ur: 'محفوظ کرنے کے بعد آپ سیدھے یہیں واپس آ جائیں گے۔',
    ar: 'بعد الحفظ ستعود مباشرة إلى هنا.',
  },
  mismatchTitle: {
    en: 'This plan is for a different audience',
    ur: 'یہ پلان کسی اور گروہ کے لیے ہے',
    ar: 'هذه الخطة مخصصة لفئة أخرى',
  },
  mismatchBody: {
    en: "This plan is for a different audience than the gender saved on your account. Please choose another plan.",
    ur: 'یہ پلان آپ کے اکاؤنٹ میں محفوظ جنس سے مختلف گروہ کے لیے ہے۔ براہ کرم کوئی اور پلان منتخب کریں۔',
    ar: 'هذه الخطة مخصصة لفئة تختلف عن الجنس المحفوظ في حسابك. يرجى اختيار خطة أخرى.',
  },
  mismatchBodyRenew: {
    en: "This plan is for a different audience than the gender saved on your account, so it can't be renewed. Please choose another plan.",
    ur: 'یہ پلان آپ کے اکاؤنٹ میں محفوظ جنس سے مختلف گروہ کے لیے ہے، اس لیے اس کی تجدید نہیں ہو سکتی۔ براہ کرم کوئی اور پلان منتخب کریں۔',
    ar: 'هذه الخطة مخصصة لفئة تختلف عن الجنس المحفوظ في حسابك، لذلك لا يمكن تجديدها. يرجى اختيار خطة أخرى.',
  },
  mismatchBodyFamily: {
    en: "This plan is for a different audience than one of the people in this family. Each person is checked against their own gender. Please choose another plan or change who is in the family.",
    ur: 'یہ پلان اس خاندان کے کسی فرد کے گروہ سے مختلف گروہ کے لیے ہے۔ ہر فرد کو اس کی اپنی جنس کے مطابق جانچا جاتا ہے۔ براہ کرم کوئی اور پلان منتخب کریں یا خاندان کے افراد تبدیل کریں۔',
    ar: 'هذه الخطة مخصصة لفئة تختلف عن فئة أحد أفراد هذه العائلة. يُفحص كل فرد وفق جنسه الخاص. يرجى اختيار خطة أخرى أو تغيير أفراد العائلة.',
  },
  mismatchAction: {
    en: 'See other plans',
    ur: 'دوسرے پلان دیکھیں',
    ar: 'عرض خطط أخرى',
  },
  lookupTitle: {
    en: 'Temporary problem',
    ur: 'عارضی مسئلہ',
    ar: 'مشكلة مؤقتة',
  },
  lookupBody: {
    en: "We couldn't check the gender for this plan right now. This is a temporary problem — try again in a moment.",
    ur: 'ہم اس وقت اس پلان کے لیے جنس کی جانچ نہیں کر سکے۔ یہ ایک عارضی مسئلہ ہے — تھوڑی دیر بعد دوبارہ کوشش کریں۔',
    ar: 'تعذّر علينا التحقق من الجنس لهذه الخطة الآن. هذه مشكلة مؤقتة — حاول مرة أخرى بعد قليل.',
  },
  lookupAction: {
    en: 'Try again',
    ur: 'دوبارہ کوشش کریں',
    ar: 'حاول مرة أخرى',
  },
  // Branch page note for a signed-in traveller with no gender (replaces "you only see plans for everyone").
  browseNote: {
    en: 'Some plans here are for women or men only. Set your gender in your profile before you buy one of them.',
    ur: 'یہاں کچھ پلان صرف خواتین یا صرف مردوں کے لیے ہیں۔ ان میں سے کوئی خریدنے سے پہلے اپنی پروفائل میں جنس درج کریں۔',
    ar: 'بعض الخطط هنا مخصصة للنساء فقط أو للرجال فقط. حدّد جنسك في ملفك الشخصي قبل شراء إحداها.',
  },
  browseNoteAction: {
    en: 'Set your gender',
    ur: 'اپنی جنس درج کریں',
    ar: 'حدّد جنسك',
  },
  // Profile page.
  fieldHelper: {
    en: 'Your gender is saved on your account and is used to check plan eligibility at all gyms. Changes are logged. Choosing "Prefer not to say" limits you to plans for everyone.',
    ur: 'آپ کی جنس آپ کے اکاؤنٹ میں محفوظ ہوتی ہے اور تمام جمز میں پلان کی اہلیت جانچنے کے لیے استعمال ہوتی ہے۔ تبدیلیاں درج کی جاتی ہیں۔ "بتانا نہیں چاہتا/چاہتی" منتخب کرنے سے آپ صرف سب کے لیے پلان خرید سکیں گے۔',
    ar: 'يُحفظ جنسك في حسابك ويُستخدم للتحقق من أهلية الخطط في جميع الصالات. تُسجَّل التغييرات. اختيار "أفضّل عدم الإفصاح" يقصر خياراتك على الخطط المتاحة للجميع.',
  },
  fieldPlaceholder: {
    en: 'Select gender',
    ur: 'جنس منتخب کریں',
    ar: 'اختر الجنس',
  },
  savedTitle: {
    en: 'Gender saved on your account',
    ur: 'جنس آپ کے اکاؤنٹ میں محفوظ ہو گئی',
    ar: 'تم حفظ الجنس في حسابك',
  },
  savedBody: {
    en: 'It now applies at every gym. The change is logged.',
    ur: 'اب یہ ہر جم میں لاگو ہوگی۔ تبدیلی درج کر لی گئی ہے۔',
    ar: 'أصبح ذلك ساريًا في كل الصالات. تم تسجيل التغيير.',
  },
  savedReturn: {
    en: 'Back to your plan',
    ur: 'اپنے پلان پر واپس جائیں',
    ar: 'العودة إلى خطتك',
  },
  returnBanner: {
    en: 'Set your gender, save, and we take you back to the plan you were buying.',
    ur: 'اپنی جنس درج کریں، محفوظ کریں، اور ہم آپ کو اس پلان پر واپس لے جائیں گے جو آپ خرید رہے تھے۔',
    ar: 'حدّد جنسك واحفظ، وسنعيدك إلى الخطة التي كنت تشتريها.',
  },
  // Family: each person's own gender.
  familyOwnGender: {
    en: "Each person's own gender is used for plan eligibility. Your gender is never used for someone else, and nothing is filled in from your profile.",
    ur: 'منصوبے کی اہلیت کے لیے ہر فرد کی اپنی جنس استعمال ہوتی ہے۔ آپ کی جنس کسی اور کے لیے کبھی استعمال نہیں ہوتی، اور آپ کی پروفائل سے کچھ پہلے سے نہیں بھرا جاتا۔',
    ar: 'تُستخدم جنس كل شخص الخاصة لتحديد أهلية الخطة. لا تُستخدم جنسك لأي شخص آخر، ولا يُملأ شيء تلقائيًا من ملفك الشخصي.',
  },
} as const

export type GenderCopyKey = keyof typeof ACCOUNT_GENDER_COPY
export const genderText = (key: GenderCopyKey, locale: GenderLocale = 'en'): string =>
  ACCOUNT_GENDER_COPY[key][locale] || ACCOUNT_GENDER_COPY[key].en

/** Same-site relative paths only: no scheme, no protocol-relative URL, no backslash tricks, never an auth page. */
export function safeReturnTo(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 500) return null
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /[\u0000-\u001f]/.test(raw)) return null
  if (raw.startsWith('/auth')) return null
  return raw
}

/** The profile screen with the gender field open; `returnTo` brings the traveller back to the plan afterwards. */
export function genderProfileHref(returnTo?: string | null): string {
  const back = safeReturnTo(returnTo)
  return `/profile?tab=fitness${back ? `&returnTo=${encodeURIComponent(back)}` : ''}`
}
