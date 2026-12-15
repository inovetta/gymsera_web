import type { Metadata } from 'next'
import Link from 'next/link'
import {
  RefreshCw, CheckCircle2, AlertCircle, Clock, FileCheck,
  CreditCard, ShieldCheck, Mail, Phone, ArrowLeft
} from 'lucide-react'

export const metadata: Metadata = {
  title: 'Refund & Cancellation Policy',
  description: 'Understand how refunds and freezes work for gym memberships and subscriptions on GymsEra. Each gym sets its own refund window.',
}

export default function RefundPolicyPage() {
  const lastUpdated = 'December 2026'

  return (
    <div className="pt-16 pb-20 bg-slate-50 min-h-screen">
      {/* Hero Header */}
      <div className="bg-slate-900 text-white py-16 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/20 text-primary text-xs font-semibold mb-4 border border-primary/30">
            <RefreshCw className="w-4 h-4" />
            <span>Fair Billing Policy</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight mb-4">
            Refund &amp; Cancellation Policy
          </h1>
          <p className="text-slate-400 text-base sm:text-lg max-w-2xl mx-auto">
            Transparent rules on refunds and subscription freezes on the GymsEra platform.
          </p>
          <div className="mt-4 text-xs text-slate-400">
            Last Updated: <span className="text-slate-300 font-medium">{lastUpdated}</span>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6">
        {/* Quick Contact Banner */}
        <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200 mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">Need help with a cancellation or refund?</p>
            <p className="text-xs text-slate-500">Contact our billing dispute department on WhatsApp or email.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="mailto:support@gymsera.com?subject=Refund%20or%20Cancellation%20Request"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-primary" />
              support@gymsera.com
            </a>
            <a
              href="https://wa.me/923055901414?text=Hello%20Gymsera%20Support%2C%20I%20have%20a%20refund%20inquiry%3A"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-600" />
              +92 305 5901414
            </a>
          </div>
        </div>

        {/* Content Card */}
        <div className="bg-white rounded-2xl p-6 sm:p-10 shadow-sm border border-slate-200 space-y-10 text-slate-700 leading-relaxed">
          {/* Section 1 */}
          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-3 flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-primary" />
              1. Overview
            </h2>
            <p className="text-sm sm:text-base mb-3">
              At GymsEra, we strive to provide a transparent and fair membership experience. Because gym memberships involve resource allocation, capacity reservations, and direct verification by partner gym hosts, the following rules specify when and how refunds and freezes apply.
            </p>
          </section>

          {/* Section 2 */}
          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Clock className="w-5 h-5 text-primary" />
              2. Refunds
            </h2>
            <p className="text-sm sm:text-base mb-3">
              Every gym sets its own refund window. Some gyms allow a refund for a short time after you buy or start your membership, and some gyms do not offer refunds at all.
            </p>
            <div className="space-y-3 text-xs sm:text-sm">
              <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-100 text-emerald-900">
                <strong className="block text-emerald-900 font-semibold mb-1">Asking for a refund</strong>
                After you buy, your membership shows the last day you can ask for a refund (&ldquo;Refund available until &hellip;&rdquo;). While your refund window is open, you can choose <em>Request refund</em> on your membership. We will ask you to confirm first. Requesting a refund <strong>ends your membership straight away</strong>, and the refund is worked out under that gym&apos;s policy.
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <strong className="block text-slate-900 font-semibold mb-1">When a refund is not available</strong>
                A refund cannot be requested after the gym&apos;s refund window has closed, after your membership has expired, after a freeze has been approved, if the gym&apos;s policy does not allow it (for example, if you have already visited), or if it has already been cancelled or refunded.
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <strong className="block text-slate-900 font-semibold mb-1">Requests that are not yet approved</strong>
                If you have submitted a request and the gym has not approved or activated it yet, you can withdraw it.
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <strong className="block text-slate-900 font-semibold mb-1">Cancelling</strong>
                Memberships cannot be cancelled by members once active. If you do not want to renew, let it expire; it will not renew by itself.
              </div>
            </div>
          </section>

          {/* Section 3 */}
          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-3 flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-primary" />
              3. Subscription Freeze Policy (Pause Plan)
            </h2>
            <p className="text-sm sm:text-base mb-3">
              If your gym allows freezing on your plan, you can <strong>request</strong> a freeze from your membership by choosing the start date and the number of days, and giving a short reason. Your membership is not frozen until the gym approves the request. Until the freeze starts, you can keep using the gym.
            </p>
            <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm text-slate-600">
              <li><strong>Allowance:</strong> Each plan has a freeze allowance set by the gym. You can&apos;t freeze for more days in total than the allowance, and you can only have one pending request at a time.</li>
              <li><strong>Extension of Validity:</strong> If the gym approves, your expiry date moves forward by exactly the days approved. Access returns automatically when the freeze ends.</li>
              <li><strong>Once approved:</strong> Once approved, a freeze can&apos;t be cancelled by you, and you can no longer ask for a refund. Until the gym approves it, you can withdraw the request.</li>
              <li><strong>Payments:</strong> A freeze has no effect on payments.</li>
            </ul>
          </section>

          {/* Section 4 */}
          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-3 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-amber-600" />
              4. Gym Closures
            </h2>
            <p className="text-sm sm:text-base">
              If a gym closes temporarily or permanently, contact the gym. Each gym decides on extensions or refunds.
            </p>
          </section>

          {/* Section 5 */}
          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-3 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-primary" />
              5. Refund Request &amp; Processing Timelines
            </h2>
            <div className="space-y-3 text-sm sm:text-base text-slate-600">
              <p>
                To ask for a refund, or if you have a dispute about one:
              </p>
              <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm">
                <li>Use the refund and freeze options on your membership in the app or on gymsera.com. For anything else, contact us at the addresses below.</li>
                <li>Alternatively, send an email to <a href="mailto:support@gymsera.com" className="text-primary hover:underline font-medium">support@gymsera.com</a> or message our WhatsApp team at <a href="https://wa.me/923055901414" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-medium">+92 305 5901414</a> with your registered phone number, gym name, and payment transaction reference.</li>
                <li>Approved refunds are processed back to your original bank account within <strong>5 to 7 business days</strong>.</li>
              </ol>
            </div>
          </section>

          {/* Section 6 */}
          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Mail className="w-5 h-5 text-primary" />
              6. Dispute Resolution Contact
            </h2>
            <p className="text-sm sm:text-base mb-4">
              If you have any questions or unresolved disputes with a partner gym regarding payment verification or cancellations, please contact us immediately:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-3">
                <Mail className="w-5 h-5 text-primary mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900 text-sm">Disputes &amp; Billing Email</p>
                  <a href="mailto:support@gymsera.com" className="text-xs sm:text-sm text-primary hover:underline font-medium">
                    support@gymsera.com
                  </a>
                </div>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-3">
                <Phone className="w-5 h-5 text-emerald-600 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900 text-sm">WhatsApp Support</p>
                  <a href="https://wa.me/923055901414" target="_blank" rel="noopener noreferrer" className="text-xs sm:text-sm text-emerald-600 hover:underline font-medium">
                    +92 305 5901414
                  </a>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Footer Navigation */}
        <div className="mt-8 flex items-center justify-between text-xs text-slate-500">
          <Link href="/privacy" className="hover:text-primary transition-colors">
            &larr; Read Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-primary transition-colors">
            Read Terms &amp; Conditions &rarr;
          </Link>
        </div>
      </div>
    </div>
  )
}
