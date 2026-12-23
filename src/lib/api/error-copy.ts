/**
 * Shared error copy table client resolver (spec §4.2).
 */
export interface ErrorCopyEntry {
  en: string
  ur: string
  ar: string
  action: 'open_upsell' | 'retry' | 'contact_owner' | 'none'
}

export const ERROR_COPY_FALLBACK: Record<string, ErrorCopyEntry> = {
  branch_limit_reached: {
    en: 'You have reached the maximum number of branches allowed by your current plan.',
    ur: 'آپ کے موجودہ پلان میں برانچز کی مقرر کردہ حد ختم ہو چکی ہے۔',
    ar: 'لقد وصلت إلى الحد الأقصى لعدد الفروع المسموح به في خطتك الحالية.',
    action: 'open_upsell',
  },
  account_over_quota: {
    en: 'Your account is over its branch quota. Upgrade your plan to add or activate more branches.',
    ur: 'آپ کا اکاؤنٹ برانچ کوٹہ سے تجاوز کر گیا ہے۔ مزید برانچز شامل کرنے کے لیے اپنا پلان اپ گریڈ کریں۔',
    ar: 'حسابك تجاوز الحصة المسموح بها من الفروع. قم بترقية خطتك لإضافة فروع إضافية.',
    action: 'open_upsell',
  },
  // P5b (R-81) and P9: the API's own copy (gymsera_be src/constants/error-copy.js).
  last_branch_in_organization: {
    en: 'This is the last branch in its organization. Deleting it also deletes the organization.',
    ur: 'یہ اس تنظیم کی آخری برانچ ہے۔ اسے حذف کرنے سے تنظیم بھی حذف ہو جائے گی۔',
    ar: 'هذا هو آخر فرع في منظمته. حذفه يحذف المنظمة أيضًا.',
    action: 'none',
  },
  last_visible_plan: {
    en: 'Travellers must always see at least one plan at each branch. Show another plan first, then hide this one.',
    ur: 'مسافروں کو ہر برانچ میں کم از کم ایک پلان نظر آنا ضروری ہے۔ پہلے کوئی اور پلان دکھائیں، پھر اسے چھپائیں۔',
    ar: 'يجب أن يرى المسافرون خطة واحدة على الأقل في كل فرع. اعرض خطة أخرى أولاً، ثم أخفِ هذه الخطة.',
    action: 'none',
  },
  visible_plan_required: {
    en: 'Turn on "Show to Travellers" for at least one plan, then try again.',
    ur: 'کم از کم ایک پلان کے لیے "مسافروں کو دکھائیں" آن کریں، پھر دوبارہ کوشش کریں۔',
    ar: 'فعّل "إظهار للمسافرين" لخطة واحدة على الأقل، ثم حاول مرة أخرى.',
    action: 'none',
  },
  iap_subscription_active: {
    en: 'This plan is billed through Apple or Google Play. Manage or cancel it through the store.',
    ur: 'یہ پلان ایپل یا گوگل پلے کے ذریعے بل کیا جاتا ہے۔ براہ کرم اسٹور کے ذریعے اس کا نظم کریں۔',
    ar: 'تتم فوترة هذه الخطة من خلال Apple أو Google Play. يمكنك إدارتها أو إلغاؤها من متجر التطبيقات.',
    action: 'none',
  },
  branch_status_immutable_here: {
    en: 'Branch status cannot be changed directly. Use the proper lifecycle actions (delete or restore).',
    ur: 'برانچ کی حیثیت براہ راست تبدیل نہیں کی جا سکتی۔ مناسب کارروائی (حذف یا بحال) کا استعمال کریں۔',
    ar: 'لا يمكن تغيير حالة الفرع مباشرة. استخدم الإجراء المناسب (حذف أو استعادة).',
    action: 'none',
  },
  store_subscription_active: {
    en: 'An active store subscription exists. Please cancel it in your Apple or Google account before deleting.',
    ur: 'ایک فعال اسٹور سبسکرپشن موجود ہے۔ اکاؤنٹ حذف کرنے سے پہلے اسے ایپل یا گوگل میں منسوخ کریں۔',
    ar: 'يوجد اشتراك نشط عبر المتجر. يرجى إلغاؤه من حساب Apple أو Google الخاص بك قبل الحذف.',
    action: 'none',
  },
  no_deletion_pending: {
    en: 'No deletion request is pending for this account.',
    ur: 'اس اکاؤنٹ کے لیے حذف کرنے کی کوئی زیر التواء درخواست نہیں ہے۔',
    ar: 'لا يوجد طلب حذف معلق لهذا الحساب.',
    action: 'none',
  },
  deletion_window_ended: {
    en: 'The 30-day grace period for undoing deletion has expired.',
    ur: 'حذف منسوخ کرنے کی 30 دن کی مہلت ختم ہو چکی ہے۔',
    ar: 'انتهت فترة السماح البالغة 30 يوماً للتراجع عن الحذف.',
    action: 'none',
  },
  account_pending_deletion: {
    en: 'Your account is scheduled for deletion. Cancel the deletion to keep using GymsEra.',
    ur: 'آپ کا اکاؤنٹ حذف کرنے کے لیے مقرر ہے۔ جمز ایرا کا استعمال جاری رکھنے کے لیے حذف کا عمل منسوخ کریں۔',
    ar: 'حسابك مجدول للحذف. قم بإلغاء الحذف للاستمرار في استخدام GymsEra.',
    action: 'none',
  },
  ledger_day_closed: {
    en: 'This ledger day is closed. Payments for this date cannot be modified.',
    ur: 'لیجر کا یہ دن بند ہو چکا ہے۔ اس تاریخ کی ادائیگیوں میں ترمیم نہیں کی جا سکتی۔',
    ar: 'تم إغلاق دفتر اليومية لهذا اليوم. لا يمكن تعديل المدفوعات المسجلة لهذا التاريخ.',
    action: 'none',
  },
  reauth_required: {
    en: 'Please confirm your password to complete this sensitive action.',
    ur: 'اس حساس کارروائی کو مکمل کرنے کے لیے براہ کرم اپنے پاس ورڈ کی تصدیق کریں۔',
    ar: 'يرجى تأكيد كلمة المرور الخاصة بك لإتمام هذا الإجراء الحساس.',
    action: 'none',
  },
  invalid_credentials: {
    en: 'Invalid email or password.',
    ur: 'غلط ای میل یا پاس ورڈ۔',
    ar: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    action: 'retry',
  },
  branch_billing_locked: {
    en: 'This branch is locked due to plan limits. Upgrade your plan to restore full access.',
    ur: 'پلان کی حد کی وجہ سے یہ برانچ لاک ہے۔ مکمل رسائی بحال کرنے کے لیے اپنا پلان اپ گریڈ کریں۔',
    ar: 'هذا الفرع مغلق بسبب قيود الخطة. قم بترقية خطتك لاستعادة الوصول الكامل.',
    action: 'open_upsell',
  },
  member_checkin_grace_expired: {
    en: 'The check-in grace period for this branch has expired.',
    ur: 'اس برانچ کے لیے چیک اِن کی رعایتی مدت ختم ہو چکی ہے۔',
    ar: 'انتهت فترة السماح لتسجيل الدخول في هذا الفرع.',
    action: 'open_upsell',
  },
  subscription_owned_by_other_account: {
    en: 'This subscription is already linked to another GymsEra account.',
    ur: 'یہ سبسکرپشن پہلے ہی دوسرے جمز ایرا اکاؤنٹ سے منسلک ہے۔',
    ar: 'هذا الاشتراك مرتبط بالفعل بحساب GymsEra آخر.',
    action: 'contact_owner',
  },
  duplicate_billing: {
    en: 'A superseded subscription is still billing at the store. Please manage your store subscriptions.',
    ur: 'پچھلی سبسکرپشن اب بھی بل ہو رہی ہے۔ براہ کرم اپنے اسٹور میں سبسکرپشن کا انتظام کریں۔',
    ar: 'لا تزال خطة سابقة تتم فوترتها عبر متجر التطبيقات. يرجى إدارتها من متجر التطبيقات.',
    action: 'contact_owner',
  },
  cross_provider_blocked: {
    en: 'You already have an active subscription on another platform. Please manage your existing subscription before switching.',
    ur: 'آپ کی سبسکرپشن پہلے ہی دوسرے پلیٹ فارم پر فعال ہے۔ نیا پلان خریدنے سے پہلے پرانی سبسکرپشن کا انتظام کریں۔',
    ar: 'لديك بالفعل اشتراك نشط على منصة أخرى. يرجى إدارة اشتراكك الحالي قبل التبديل.',
    action: 'contact_owner',
  },
  // NEW-429 (traveller membership lifecycle): the API's own sentences, see gymsera_be docs/changes/NEW-429.md.
  member_cancel_not_allowed: {
    en: 'Cancellation is no longer available. Ask for a refund if you are eligible, or contact the gym.',
    ur: 'منسوخی اب دستیاب نہیں۔ اگر آپ اہل ہیں تو ریفنڈ کی درخواست کریں، ورنہ جم سے رابطہ کریں۔',
    ar: 'لم يعد الإلغاء متاحاً. اطلب استرداداً إن كنت مؤهلاً، أو تواصل مع النادي.',
    action: 'none',
  },
  freeze_not_allowed: {
    en: 'This plan does not allow freezing.',
    ur: 'اس پلان میں فریز کی اجازت نہیں ہے۔',
    ar: 'لا تسمح هذه الخطة بالتجميد.',
    action: 'none',
  },
  freeze_allowance_exceeded: {
    en: 'Those freeze days are more than your plan still allows. Choose fewer days.',
    ur: 'یہ فریز دن آپ کے پلان کی باقی اجازت سے زیادہ ہیں۔ کم دن منتخب کریں۔',
    ar: 'أيام التجميد أكثر مما تسمح به خطتك. اختر أياماً أقل.',
    action: 'retry',
  },
  freeze_start_out_of_range: {
    en: 'A freeze must start today or later, and before your membership ends.',
    ur: 'فریز آج یا اس کے بعد، اور رکنیت ختم ہونے سے پہلے شروع ہونا چاہیے۔',
    ar: 'يجب أن يبدأ التجميد اليوم أو لاحقاً وقبل انتهاء عضويتك.',
    action: 'retry',
  },
  freeze_notice_window_exceeded: {
    en: 'A freeze can be requested no more than 30 days ahead.',
    ur: 'فریز کی درخواست زیادہ سے زیادہ 30 دن پہلے دی جا سکتی ہے۔',
    ar: 'يمكن طلب التجميد قبل 30 يوماً كحد أقصى.',
    action: 'retry',
  },
  invalid_freeze_dates: {
    en: 'The freeze end date must be after its start date.',
    ur: 'فریز کی اختتامی تاریخ آغاز کے بعد ہونی چاہیے۔',
    ar: 'يجب أن يكون تاريخ انتهاء التجميد بعد تاريخ البدء.',
    action: 'retry',
  },
  freeze_request_exists: {
    en: 'You already have a pending or approved freeze on this membership.',
    ur: 'اس رکنیت پر پہلے سے زیر التوا یا منظور شدہ فریز موجود ہے۔',
    ar: 'لديك بالفعل طلب تجميد معلق أو معتمد على هذه العضوية.',
    action: 'none',
  },
  freeze_membership_not_active: {
    en: 'Only an active membership can be frozen.',
    ur: 'صرف فعال رکنیت کو فریز کیا جا سکتا ہے۔',
    ar: 'لا يمكن تجميد إلا العضوية النشطة.',
    action: 'none',
  },
  freeze_request_decided: {
    en: 'The gym has already answered this freeze request. Refresh to see the result.',
    ur: 'جم اس فریز درخواست پر فیصلہ کر چکا ہے۔ نتیجہ دیکھنے کے لیے صفحہ ریفریش کریں۔',
    ar: 'قرر النادي بالفعل بشأن طلب التجميد. حدّث الصفحة لرؤية النتيجة.',
    action: 'retry',
  },
  invalid_reminder_days: {
    en: 'Choose a reminder of 1, 3 or 7 days before your membership ends.',
    ur: 'رکنیت ختم ہونے سے 1، 3 یا 7 دن پہلے کی یاد دہانی منتخب کریں۔',
    ar: 'اختر تذكيراً قبل انتهاء العضوية بيوم أو 3 أو 7 أيام.',
    action: 'retry',
  },
  refund_window_closed: {
    en: 'The refund period for this membership has ended.',
    ur: 'اس رکنیت کے ریفنڈ کی مدت ختم ہو چکی ہے۔',
    ar: 'انتهت فترة الاسترداد لهذه العضوية.',
    action: 'none',
  },
  refund_after_freeze: {
    en: 'A refund is not available after a freeze was approved.',
    ur: 'فریز منظور ہونے کے بعد ریفنڈ دستیاب نہیں۔',
    ar: 'الاسترداد غير متاح بعد الموافقة على التجميد.',
    action: 'none',
  },
  refund_membership_expired: {
    en: 'Expired memberships cannot be refunded.',
    ur: 'ختم شدہ رکنیت کا ریفنڈ نہیں ہو سکتا۔',
    ar: 'لا يمكن استرداد العضويات المنتهية.',
    action: 'none',
  },
  refund_already_requested: {
    en: 'This membership is already cancelled or a refund was already requested.',
    ur: 'یہ رکنیت پہلے ہی منسوخ ہے یا ریفنڈ کی درخواست دی جا چکی ہے۔',
    ar: 'هذه العضوية ملغاة بالفعل أو تم طلب استرداد لها.',
    action: 'none',
  },
  refund_membership_not_active: {
    en: 'Only an active or frozen membership can request a refund.',
    ur: 'صرف فعال یا فریز شدہ رکنیت ریفنڈ مانگ سکتی ہے۔',
    ar: 'لا يمكن طلب الاسترداد إلا لعضوية نشطة أو مجمّدة.',
    action: 'none',
  },
  refunds_disabled: {
    en: 'This gym does not give refunds.',
    ur: 'یہ جم ریفنڈ نہیں دیتا۔',
    ar: 'لا يقدّم هذا النادي استرداداً.',
    action: 'none',
  },
  not_cancelled: {
    en: 'Cancel the subscription first, then ask for a refund.',
    ur: 'پہلے سبسکرپشن منسوخ کریں، پھر ریفنڈ مانگیں۔',
    ar: 'ألغِ الاشتراك أولاً ثم اطلب الاسترداد.',
    action: 'none',
  },
  no_refundable_payment: {
    en: 'There is no completed payment on this membership to refund.',
    ur: 'اس رکنیت پر ریفنڈ کے قابل کوئی مکمل ادائیگی نہیں ہے۔',
    ar: 'لا توجد دفعة مكتملة قابلة للاسترداد على هذه العضوية.',
    action: 'none',
  },
  already_refunded: {
    en: 'The payment on this membership has already been refunded.',
    ur: 'اس رکنیت کی ادائیگی پہلے ہی ریفنڈ ہو چکی ہے۔',
    ar: 'تم استرداد الدفعة لهذه العضوية بالفعل.',
    action: 'none',
  },
  invalid_refund_amount: {
    en: 'The refund amount must be greater than zero.',
    ur: 'ریفنڈ کی رقم صفر سے زیادہ ہونی چاہیے۔',
    ar: 'يجب أن يكون مبلغ الاسترداد أكبر من صفر.',
    action: 'none',
  },
  refund_exceeds_refundable: {
    en: 'The refund is more than the amount that can still be refunded.',
    ur: 'ریفنڈ اس رقم سے زیادہ ہے جو واپس کی جا سکتی ہے۔',
    ar: 'الاسترداد أكبر من المبلغ القابل للاسترداد.',
    action: 'none',
  },
  idempotency_key_reused: {
    en: 'This request was already used for a different membership. Please try again.',
    ur: 'یہ درخواست پہلے کسی اور رکنیت کے لیے استعمال ہو چکی ہے۔ دوبارہ کوشش کریں۔',
    ar: 'تم استخدام هذا الطلب لعضوية أخرى. حاول مرة أخرى.',
    action: 'retry',
  },
  freeze_allowance_used: {
    en: 'You have used all freeze days allowed by this plan.',
    ur: 'آپ اس پلان کے تمام فریز دن استعمال کر چکے ہیں۔',
    ar: 'لقد استخدمت جميع أيام التجميد في هذه الخطة.',
    action: 'none',
  },
  freeze_request_pending: {
    en: 'Your freeze request is waiting for the gym to approve it.',
    ur: 'آپ کی فریز درخواست جم کی منظوری کی منتظر ہے۔',
    ar: 'طلب التجميد بانتظار موافقة النادي.',
    action: 'none',
  },
  membership_not_active: {
    en: 'Only an active membership can request a freeze.',
    ur: 'صرف فعال رکنیت کو فریز کیا جا سکتا ہے۔',
    ar: 'لا يمكن تجميد إلا العضوية النشطة.',
    action: 'none',
  },
  reminder_not_available: {
    en: 'Reminders are available only for active or frozen memberships with an end date in the future.',
    ur: 'یاد دہانی صرف فعال یا فریز شدہ رکنیت کے لیے دستیاب ہے جس کی اختتامی تاریخ مستقبل میں ہو۔',
    ar: 'التذكيرات متاحة فقط للعضويات النشطة أو المجمّدة التي ينتهي تاريخها في المستقبل.',
    action: 'none',
  },
  validation_error: {
    en: 'Some information you entered is invalid. Please review and correct it.',
    ur: 'درج کردہ معلومات درست نہیں ہے۔ براہ کرم جانچ پڑتال کریں۔',
    ar: 'بعض المعلومات المدخلة غير صحيحة. يرجى المراجعة والتصحيح.',
    action: 'retry',
  },
  // Contract v2 A1 G16: was `tenant_not_active`.
  organization_not_active: {
    en: 'Your gym is not live yet. Finish setting it up to use this.',
    ur: 'آپ کا جم ابھی فعال نہیں ہوا۔ اسے استعمال کرنے کے لیے سیٹ اپ مکمل کریں۔',
    ar: 'ناديك الرياضي غير مفعّل بعد. أكمل إعداده لاستخدام هذه الميزة.',
    action: 'none',
  },
  // Contract v2 A1 G16: was `missing_tenant_context`.
  missing_organization_context: {
    en: 'Choose a gym to continue.',
    ur: 'جاری رکھنے کے لیے ایک جم منتخب کریں۔',
    ar: 'اختر نادياً رياضياً للمتابعة.',
    action: 'none',
  },
  // Phase 7 P2 (BUG-11): the gym's own database could not be reached.
  tenant_unavailable: {
    en: 'We could not load your gym right now. Please try again.',
    ur: 'ہم اس وقت آپ کا جم لوڈ نہیں کر سکے۔ براہ کرم دوبارہ کوشش کریں۔',
    ar: 'تعذّر تحميل ناديك الرياضي الآن. يرجى المحاولة مرة أخرى.',
    action: 'retry',
  },
  // Phase 7 P2 (NEW-113): approval needs a real city.
  city_required: {
    en: 'This gym has no city yet. Set its city, then approve it.',
    ur: 'اس جم کا شہر ابھی درج نہیں ہے۔ پہلے شہر درج کریں، پھر منظور کریں۔',
    ar: 'لم تُحدَّد مدينة لهذا النادي بعد. حدّد المدينة ثم وافق عليه.',
    action: 'none',
  },
  // Contract v2 §6: was `tenant_not_found`.
  organization_not_found: {
    en: 'Organization not found or not active.',
    ur: 'ادارہ نہیں ملا یا غیر فعال ہے۔',
    ar: 'المؤسسة غير موجودة أو غير نشطة.',
    action: 'none',
  },
  unauthorized: {
    en: 'You are not signed in or your session has expired. Please sign in again.',
    ur: 'آپ لاگ ان نہیں ہیں یا آپ کا سیشن ختم ہو چکا ہے۔ براہ کرم دوبارہ لاگ ان کریں۔',
    ar: 'لم يتم تسجيل دخولك أو انتهت جلستك. يرجى تسجيل الدخول مرة أخرى.',
    action: 'retry',
  },
  token_expired: {
    en: 'Your session token has expired. Please refresh your session or sign in again.',
    ur: 'آپ کا سیشن ٹوکن ختم ہو چکا ہے۔ براہ کرم دوبارہ لاگ ان کریں۔',
    ar: 'انتهت صلاحية رمز الجلسة. يرجى تسجيل الدخول مرة أخرى.',
    action: 'retry',
  },
  token_revoked: {
    en: 'Your session has been signed out or revoked. Please sign in again.',
    ur: 'آپ کا سیشن ختم کر دیا گیا ہے۔ براہ کرم دوبارہ لاگ ان کریں۔',
    ar: 'تم إلغاء الجلسة. يرجى تسجيل الدخول مرة أخرى.',
    action: 'retry',
  },
  forbidden: {
    en: 'You do not have permission to perform this action.',
    ur: 'آپ کو یہ کارروائی کرنے کی اجازت نہیں ہے۔',
    ar: 'ليس لديك الإذن للقيام بهذا الإجراء.',
    action: 'none',
  },
  not_found: {
    en: 'The requested resource was not found.',
    ur: 'درخواست کردہ ریکارڈ نہیں ملا۔',
    ar: 'المورد المطلوب غير موجود.',
    action: 'none',
  },
  conflict: {
    en: 'A record with this information already exists or has been modified.',
    ur: 'اس معلومات کے ساتھ ریکارڈ پہلے سے موجود ہے یا تبدیل ہو چکا ہے۔',
    ar: 'يوجد سجل بهذه البيانات بالفعل أو تم تعديله.',
    action: 'retry',
  },
  request_in_progress: {
    en: 'A request with this idempotency key is already in progress. Please wait.',
    ur: 'اس کلید کے ساتھ درخواست پر پہلے سے عمل جاری ہے۔ براہ کرم انتظار کریں۔',
    ar: 'الطلب قيد المعالجة بالفعل. يرجى الانتظار.',
    action: 'retry',
  },
  // NEW-433: shown to members buying a service, so the wording is plain. ur and ar NEED NATIVE-SPEAKER REVIEW.
  idempotency_key_reuse: {
    en: 'This request could not be completed as sent. Please start again.',
    ur: 'یہ درخواست جیسے بھیجی گئی تھی ویسے مکمل نہیں ہو سکی۔ براہ کرم دوبارہ شروع کریں۔',
    ar: 'تعذّر إكمال هذا الطلب كما أُرسل. يرجى البدء من جديد.',
    action: 'retry',
  },
  rate_limit_exceeded: {
    en: 'Too many requests. Please wait a moment before trying again.',
    ur: 'بہت زیادہ درخواستیں۔ براہ کرم کچھ دیر بعد کوشش کریں۔',
    ar: 'طلبات كثيرة جداً. يرجى الانتظار لحظة والمحاولة لاحقاً.',
    action: 'retry',
  },
  internal_error: {
    en: 'An unexpected server error occurred. Please try again later.',
    ur: 'سرور کی غیر متوقع خرابی۔ براہ کرم کچھ دیر بعد کوشش کریں۔',
    ar: 'حدث خطأ غير متوقع في الخادم. يرجى المحاولة لاحقاً.',
    action: 'retry',
  },
  request_timeout: {
    en: 'The server took too long to process your request. Please try again.',
    ur: 'سرور کو آپ کی درخواست پر عمل کرنے میں بہت وقت لگا۔ براہ کرم دوبارہ کوشش کریں۔',
    ar: 'استغرق الخادم وقتاً أطول من المتوقع لمعالجة طلبك. يرجى المحاولة مرة أخرى.',
    action: 'retry',
  },
  // NEW-432 (gymsera_be docs/changes/NEW-432.md §3): the English is the server's own sentence.
  // NEW-435: stale_quote also means a referral on the quote is no longer valid. ur and ar NEED NATIVE-SPEAKER REVIEW.
  stale_quote: {
    en: 'This quote expired or no longer matches the current membership price. Request a new quote.',
    ur: 'یہ کوٹ ختم ہو چکا ہے یا موجودہ رکنیت کی قیمت سے مطابقت نہیں رکھتا۔ نیا کوٹ حاصل کریں۔',
    ar: 'انتهت صلاحية هذا العرض أو لم يعد يطابق سعر العضوية الحالي. اطلب عرضًا جديدًا.',
    action: 'retry',
  },
  // NEW-435 referral (gymsera_be docs/changes/NEW-435.md §5). Generic on purpose: no copy says whether an account,
  // a contact or a membership history exists. NEEDS NATIVE-SPEAKER REVIEW for ur and ar (machine-drafted).
  referral_invitation_unavailable: {
    en: 'This referral offer is not available. You can still join at the standard price.',
    ur: 'یہ ریفرل آفر دستیاب نہیں ہے۔ آپ معمول کی قیمت پر پھر بھی شامل ہو سکتے ہیں۔',
    ar: 'عرض الإحالة هذا غير متاح. لا يزال بإمكانك الانضمام بالسعر العادي.',
    action: 'none',
  },
  referral_limit_reached: {
    en: 'This referral offer is no longer available. You can still join at the standard price.',
    ur: 'یہ ریفرل آفر اب دستیاب نہیں ہے۔ آپ معمول کی قیمت پر پھر بھی شامل ہو سکتے ہیں۔',
    ar: 'عرض الإحالة هذا لم يعد متاحًا. لا يزال بإمكانك الانضمام بالسعر العادي.',
    action: 'none',
  },
  referral_partner_inactive: {
    en: 'This referral offer is not available right now. You can still join at the standard price.',
    ur: 'یہ ریفرل آفر اس وقت دستیاب نہیں ہے۔ آپ معمول کی قیمت پر پھر بھی شامل ہو سکتے ہیں۔',
    ar: 'عرض الإحالة هذا غير متاح حاليًا. لا يزال بإمكانك الانضمام بالسعر العادي.',
    action: 'none',
  },
  referral_programme_disabled: {
    en: 'Referral offers are not available at this gym right now. You can still join at the standard price.',
    ur: 'اس جم میں ابھی ریفرل آفرز دستیاب نہیں ہیں۔ آپ معمول کی قیمت پر پھر بھی شامل ہو سکتے ہیں۔',
    ar: 'عروض الإحالة غير متاحة في هذا النادي حاليًا. لا يزال بإمكانك الانضمام بالسعر العادي.',
    action: 'none',
  },
  referral_member_ineligible: {
    en: 'This referral offer cannot be used for this purchase. You can still join at the standard price.',
    ur: 'یہ ریفرل آفر اس خریداری کے لیے استعمال نہیں ہو سکتی۔ آپ معمول کی قیمت پر پھر بھی شامل ہو سکتے ہیں۔',
    ar: 'لا يمكن استخدام عرض الإحالة هذا لهذه العملية. لا يزال بإمكانك الانضمام بالسعر العادي.',
    action: 'none',
  },
  referral_option_ineligible: {
    en: 'This referral offer does not apply to the selected plan option. You can still join at the standard price.',
    ur: 'یہ ریفرل آفر منتخب پلان آپشن پر لاگو نہیں ہوتی۔ آپ معمول کی قیمت پر پھر بھی شامل ہو سکتے ہیں۔',
    ar: 'عرض الإحالة هذا لا ينطبق على خيار الخطة المحدد. لا يزال بإمكانك الانضمام بالسعر العادي.',
    action: 'none',
  },
  // NEW-434 family membership (gymsera_be docs/changes/NEW-434.md §7). Generic on purpose: nothing says whether an account,
  // a membership or an invitation exists for a given address. ur and ar NEED NATIVE-SPEAKER REVIEW (machine-drafted).
  verified_email_not_found: {
    en: "We couldn't send an invitation to that address. Check the email, or ask the person to verify it on GymsEra, then try again.",
    ur: 'ہم اس پتے پر دعوت نہیں بھیج سکے۔ ای میل چیک کریں، یا اس شخص سے کہیں کہ جمز ایرا پر اسے تصدیق کرے، پھر دوبارہ کوشش کریں۔',
    ar: 'تعذّر إرسال دعوة إلى هذا العنوان. تحقق من البريد، أو اطلب من الشخص توثيقه في GymsEra، ثم حاول مرة أخرى.',
    action: 'none',
  },
  member_subscription_exists: {
    en: "This person can't be added to a family plan right now. Choose someone else or ask the gym for help.",
    ur: 'اس شخص کو اس وقت فیملی پلان میں شامل نہیں کیا جا سکتا۔ کسی اور کو منتخب کریں یا جم سے مدد لیں۔',
    ar: 'لا يمكن إضافة هذا الشخص إلى خطة العائلة حاليًا. اختر شخصًا آخر أو اطلب المساعدة من النادي.',
    action: 'none',
  },
  family_capacity_reached: {
    en: 'This family plan is full. Remove an invitation before inviting someone else.',
    ur: 'یہ فیملی پلان بھر چکا ہے۔ کسی اور کو مدعو کرنے سے پہلے ایک دعوت ہٹائیں۔',
    ar: 'خطة العائلة هذه ممتلئة. أزل دعوة قبل دعوة شخص آخر.',
    action: 'none',
  },
  family_members_not_ready: {
    en: 'Everyone must accept their invitation before you can see the price.',
    ur: 'قیمت دیکھنے سے پہلے سب کو اپنی دعوت قبول کرنا ہوگی۔',
    ar: 'يجب أن يقبل الجميع دعوتهم قبل أن تتمكن من رؤية السعر.',
    action: 'none',
  },
  family_slot_occupied: {
    en: 'That slot already has an invitation or a member. Choose another slot.',
    ur: 'اس سلاٹ میں پہلے سے دعوت یا رکن موجود ہے۔ کوئی اور سلاٹ منتخب کریں۔',
    ar: 'هذه الخانة تحتوي بالفعل على دعوة أو عضو. اختر خانة أخرى.',
    action: 'none',
  },
  family_minimum_not_met: {
    en: 'This family plan needs more members before it can start.',
    ur: 'یہ فیملی پلان شروع ہونے کے لیے مزید اراکین چاہتا ہے۔',
    ar: 'تحتاج خطة العائلة هذه إلى مزيد من الأعضاء قبل أن تبدأ.',
    action: 'none',
  },
  // Server 338c6111: list budget and routing errors of the traveller family routes. Machine-drafted ur/ar: native review needed.
  family_tenant_limit_exceeded: {
    en: 'You belong to too many gyms to list at once. Please contact support.',
    ur: 'آپ بہت سے جمز کے رکن ہیں، سب ایک ساتھ نہیں دکھائے جا سکتے۔ براہِ کرم سپورٹ سے رابطہ کریں۔',
    ar: 'أنت منتسب إلى عدد كبير من النوادي لا يمكن عرضها دفعة واحدة. يرجى التواصل مع الدعم.',
    action: 'none',
  },
  family_list_window_exceeded: {
    en: 'This page of your families is too far down the list. Go back to the first pages.',
    ur: 'آپ کی فیملیز کی فہرست کا یہ صفحہ بہت آگے ہے۔ پہلے صفحات پر واپس جائیں۔',
    ar: 'هذه الصفحة من عائلاتك بعيدة جداً في القائمة. ارجع إلى الصفحات الأولى.',
    action: 'none',
  },
  family_cursor_invalid: {
    en: 'Your list changed, so it was reloaded from the start.',
    ur: 'آپ کی فہرست تبدیل ہو گئی، اس لیے اسے شروع سے دوبارہ لوڈ کیا گیا۔',
    ar: 'تغيّرت قائمتك، لذلك أُعيد تحميلها من البداية.',
    action: 'retry',
  },
  family_list_membership_window_exceeded: {
    en: 'You are in too many families to list at once. Please contact support.',
    ur: 'آپ بہت زیادہ فیملیز میں شامل ہیں، سب ایک ساتھ نہیں دکھائی جا سکتیں۔ براہِ کرم سپورٹ سے رابطہ کریں۔',
    ar: 'أنت ضمن عدد كبير من العائلات لا يمكن عرضها دفعة واحدة. يرجى التواصل مع الدعم.',
    action: 'none',
  },
  family_invitation_list_window_exceeded: {
    en: 'This page of your invitations is too far down the list. Go back to the first pages.',
    ur: 'آپ کی دعوتوں کی فہرست کا یہ صفحہ بہت آگے ہے۔ پہلے صفحات پر واپس جائیں۔',
    ar: 'هذه الصفحة من دعواتك بعيدة جداً في القائمة. ارجع إلى الصفحات الأولى.',
    action: 'none',
  },
  family_tenant_lookup_unavailable: {
    en: 'Your families cannot be loaded right now. Please try again in a moment.',
    ur: 'آپ کی فیملیز ابھی لوڈ نہیں ہو سکتیں۔ براہِ کرم تھوڑی دیر بعد دوبارہ کوشش کریں۔',
    ar: 'تعذّر تحميل عائلاتك الآن. يرجى المحاولة بعد قليل.',
    action: 'retry',
  },
  family_not_found: {
    en: 'This family could not be found.',
    ur: 'یہ فیملی نہیں ملی۔',
    ar: 'تعذّر العثور على هذه العائلة.',
    action: 'none',
  },
  family_plan_not_found: {
    en: 'This family plan is not available.',
    ur: 'یہ فیملی پلان دستیاب نہیں ہے۔',
    ar: 'خطة العائلة هذه غير متاحة.',
    action: 'none',
  },
  family_already_active: {
    en: 'This family has already been checked out.',
    ur: 'اس فیملی کا چیک آؤٹ پہلے ہی ہو چکا ہے۔',
    ar: 'تمت عملية الدفع لهذه العائلة بالفعل.',
    action: 'none',
  },
  family_invitation_not_found: {
    en: 'This invitation is no longer available.',
    ur: 'یہ دعوت اب دستیاب نہیں ہے۔',
    ar: 'هذه الدعوة لم تعد متاحة.',
    action: 'none',
  },
  invitation_expired: {
    en: 'This invitation is no longer available.',
    ur: 'یہ دعوت اب دستیاب نہیں ہے۔',
    ar: 'هذه الدعوة لم تعد متاحة.',
    action: 'none',
  },
  invitation_already_used: {
    en: 'This invitation is no longer available.',
    ur: 'یہ دعوت اب دستیاب نہیں ہے۔',
    ar: 'هذه الدعوة لم تعد متاحة.',
    action: 'none',
  },
  invitation_request_invalid: {
    en: 'Please check the details and try again.',
    ur: 'براہ کرم تفصیلات چیک کر کے دوبارہ کوشش کریں۔',
    ar: 'يرجى التحقق من التفاصيل والمحاولة مرة أخرى.',
    action: 'none',
  },
  family_price_size_missing: {
    en: "A price isn't set for this number of members. Change the number of people or ask the gym.",
    ur: 'اتنے اراکین کے لیے قیمت مقرر نہیں ہے۔ افراد کی تعداد بدلیں یا جم سے پوچھیں۔',
    ar: 'لم يُحدَّد سعر لهذا العدد من الأعضاء. غيّر عدد الأشخاص أو اسأل النادي.',
    action: 'none',
  },
  family_payment_unverified: {
    en: 'The payment for this family has not been confirmed yet.',
    ur: 'اس فیملی کی ادائیگی کی ابھی تصدیق نہیں ہوئی۔',
    ar: 'لم يتم تأكيد دفعة هذه العائلة بعد.',
    action: 'none',
  },
  qr_member_inactive: {
    en: 'This QR code is not available yet. It works once the membership is active.',
    ur: 'یہ کیو آر کوڈ ابھی دستیاب نہیں۔ رکنیت فعال ہونے پر یہ کام کرے گا۔',
    ar: 'رمز QR هذا غير متاح بعد. يعمل عند تفعيل الاشتراك.',
    action: 'none',
  },
  // NEW-433 additional services (gymsera_be docs/changes/NEW-433.md §3). Generic on purpose. ur and ar NEED NATIVE-SPEAKER REVIEW
  // (machine-drafted). stale_quote and quote_already_used above also serve services.
  service_purchase_not_found: {
    en: 'This service purchase could not be found.',
    ur: 'یہ سروس خریداری نہیں ملی۔',
    ar: 'تعذّر العثور على عملية شراء هذه الخدمة.',
    action: 'none',
  },
  service_purchase_not_renewable: {
    en: 'This service cannot be renewed right now. Only an active service can be renewed.',
    ur: 'اس سروس کی تجدید ابھی نہیں ہو سکتی۔ صرف فعال سروس کی تجدید ہو سکتی ہے۔',
    ar: 'لا يمكن تجديد هذه الخدمة الآن. يمكن تجديد الخدمة النشطة فقط.',
    action: 'none',
  },
  service_not_found: {
    en: 'This service could not be found. It may no longer be offered.',
    ur: 'یہ سروس نہیں ملی۔ ہو سکتا ہے اب پیش نہ کی جا رہی ہو۔',
    ar: 'تعذّر العثور على هذه الخدمة. ربما لم تعد متاحة.',
    action: 'none',
  },
  service_option_not_found: {
    en: 'This service option could not be found. Please choose another option.',
    ur: 'یہ سروس آپشن نہیں ملا۔ براہ کرم کوئی دوسرا آپشن منتخب کریں۔',
    ar: 'تعذّر العثور على خيار الخدمة هذا. يرجى اختيار خيار آخر.',
    action: 'none',
  },
  service_inactive: {
    en: 'This service is not available for purchase right now.',
    ur: 'یہ سروس اس وقت خریداری کے لیے دستیاب نہیں ہے۔',
    ar: 'هذه الخدمة غير متاحة للشراء حاليًا.',
    action: 'none',
  },
  pending_payment_exists: {
    en: 'This purchase already has a payment waiting. Please check with the gym reception.',
    ur: 'اس خریداری کی ادائیگی پہلے سے زیر التواء ہے۔ براہ کرم جم کے ریسپشن سے رابطہ کریں۔',
    ar: 'هناك دفعة معلّقة بالفعل لهذه العملية. يرجى مراجعة استقبال النادي.',
    action: 'none',
  },
  branch_required: {
    en: 'Please choose a branch first.',
    ur: 'براہ کرم پہلے برانچ منتخب کریں۔',
    ar: 'يرجى اختيار الفرع أولاً.',
    action: 'none',
  },
  quote_amount_mismatch: {
    en: 'Payment amount does not match the quoted amount.',
    ur: 'ادائیگی کی رقم کوٹ کی گئی رقم سے مطابقت نہیں رکھتی۔',
    ar: 'مبلغ الدفع لا يطابق المبلغ المعروض.',
    action: 'retry',
  },
  quote_already_used: {
    en: 'This quote has already been used.',
    ur: 'یہ کوٹ پہلے ہی استعمال ہو چکا ہے۔',
    ar: 'تم استخدام هذا العرض بالفعل.',
    action: 'retry',
  },
  pricing_option_inactive: {
    en: 'This pricing option is not available for purchase.',
    ur: 'یہ قیمت کا آپشن خریداری کے لیے دستیاب نہیں ہے۔',
    ar: 'خيار التسعير هذا غير متاح للشراء.',
    action: 'none',
  },
  pricing_option_not_found: {
    en: 'Pricing option not found.',
    ur: 'قیمت کا آپشن نہیں ملا۔',
    ar: 'لم يتم العثور على خيار التسعير.',
    action: 'none',
  },
  discount_not_eligible: {
    en: 'No submitted discount is eligible for this purchase.',
    ur: 'جمع کرائی گئی کوئی رعایت اس خریداری کے لیے اہل نہیں ہے۔',
    ar: 'لا يوجد خصم مقدَّم مؤهل لهذه العملية.',
    action: 'none',
  },
  // NEW-432 audience (409). The English is the server's own sentence; ur and ar need native-speaker review.
  plan_audience_mismatch: {
    en: 'This member does not match the plan audience.',
    ur: 'یہ رکن اس پلان کے مخصوص گروہ سے مطابقت نہیں رکھتا۔',
    ar: 'هذا العضو لا يتوافق مع الفئة المخصصة لهذه الخطة.',
    action: 'none',
  },
  profile_gender_required: {
    en: 'Complete the member profile gender before purchasing this plan.',
    ur: 'اس پلان کی خریداری سے پہلے رکن کی پروفائل میں جنس مکمل کریں۔',
    ar: 'أكمل بيانات الجنس في ملف العضو قبل شراء هذه الخطة.',
    action: 'none',
  },
}

export function resolveApiError(error: unknown, locale: 'en' | 'ur' | 'ar' = 'en'): {
  code: string | null
  message: string
  action: 'open_upsell' | 'retry' | 'contact_owner' | 'none'
  requestId: string | null
} {
  const err = error as {
    response?: {
      data?: {
        message?: string
        code?: string
        error?: { code?: string; message?: string; details?: unknown; requestId?: string }
        requestId?: string
        errors?: Array<{ field?: string; message?: string }>
      }
      headers?: Record<string, string>
    }
    message?: string
  }

  const data = err?.response?.data
  const code = data?.error?.code || data?.code || null
  const requestId = data?.error?.requestId || data?.requestId || err?.response?.headers?.['x-request-id'] || null

  const fallbackMsg =
    (data?.errors && data.errors.length > 0 ? data.errors.map((e) => e.message || e.field).join(', ') : null) ||
    data?.error?.message ||
    data?.message ||
    err?.message ||
    'An unexpected error occurred.'

  if (code && ERROR_COPY_FALLBACK[code]) {
    if (code === 'validation_error') {
      const fieldMsg =
        (data?.errors && data.errors.length > 0
          ? data.errors.map((e) => e.message || e.field).filter(Boolean).join('. ')
          : null) ||
        (Array.isArray((data?.error?.details as any)?.errors)
          ? (data!.error!.details as any).errors.map((e: any) => e.message || e.field).filter(Boolean).join('. ')
          : null)
      if (fieldMsg) {
        return {
          code,
          message: fieldMsg,
          action: 'retry',
          requestId,
        }
      }
    }

    // The server's own sentence carries a number the table cannot (NEW-429: the remaining freeze days).
    if (code === 'freeze_allowance_exceeded') {
      const remaining = (data?.error?.details as { remainingDays?: unknown } | undefined)?.remainingDays
      const serverMessage = data?.error?.message || data?.message
      const message =
        serverMessage ||
        (typeof remaining === 'number' ? `Freeze days exceed the ${remaining}-day remaining allowance` : null)
      if (message) return { code, message, action: 'retry', requestId }
    }

    const entry = ERROR_COPY_FALLBACK[code]
    return {
      code,
      message: entry[locale] || entry.en,
      action: entry.action,
      requestId,
    }
  }

  return {
    code,
    message: fallbackMsg,
    action: 'none',
    requestId,
  }
}
