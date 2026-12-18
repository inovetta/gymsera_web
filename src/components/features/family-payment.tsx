'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Landmark, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { discoveryApi, HostPaymentDetails } from '@/lib/api/discovery'
import { CheckoutResult } from '@/lib/api/families'
import { meApi } from '@/lib/api/me'
import { resolveApiError } from '@/lib/api/error-copy'
import { PROOF_MAX_BYTES, PROOF_TYPES, COPY } from '@/components/features/subscribe-flow-dialog'
import { famText } from '@/lib/families'
import { formatAmount } from '@/lib/pricing'

const present = (v?: unknown): v is string => typeof v === 'string' && v.trim().length > 0

/**
 * NEW-434: after checkout the family has ONE payment, like an individual membership purchase. The server sends the
 * payment (amount, method). Bank details come from the checkout response when it carries them, otherwise from the
 * gym's payment details. A BANK_TRANSFER takes a receipt on the same proof route as any membership payment.
 */
export function FamilyPayment({ result, businessId }: { result: CheckoutResult; businessId?: string }) {
  const payment = result.payment
  const fileInput = useRef<HTMLInputElement>(null)
  const [proof, setProof] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const fromResponse = (result.bankInstructions ?? result.paymentDetails ?? payment?.bankDetails ?? null) as HostPaymentDetails | null
  const isBank = payment?.method === 'BANK_TRANSFER'
  const fetched = useQuery({
    queryKey: ['family-payment-details', businessId],
    queryFn: () => discoveryApi.getPaymentDetails(businessId!),
    enabled: isBank && !fromResponse && !!businessId,
  })
  const details = fromResponse ?? fetched.data ?? null

  const upload = useMutation({
    mutationFn: () => meApi.uploadPaymentProof(payment!.id, proof!),
    onSuccess: () => { setSent(true); setError(null) },
    onError: (err) => setError(resolveApiError(err).message),
  })

  const pick = (file?: File) => {
    setError(null)
    if (!file) return
    if (!PROOF_TYPES.includes(file.type)) { setProof(null); setError(COPY.proofType); return }
    if (file.size > PROOF_MAX_BYTES) { setProof(null); setError(COPY.proofSize); return }
    setProof(file)
  }

  if (!payment) return null
  return (
    <div className="rounded-xl border p-4 space-y-3 text-sm" data-testid="family-payment">
      <p className="font-semibold">{famText('payTitle')}</p>
      <div className="flex justify-between"><span className="text-muted-foreground">{famText('payMethod')}</span><span className="font-medium" data-testid="family-payment-method">{payment.method ?? '—'}</span></div>
      {payment.amount !== undefined && (
        <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span className="font-bold" data-testid="family-payment-amount">{formatAmount(payment.amount, payment.currency)}</span></div>
      )}

      {isBank ? (
        <>
          <p className="text-xs text-muted-foreground">{famText('payBank')}</p>
          {details && (
            <div className="rounded-lg bg-muted p-3 space-y-0.5 text-xs" data-testid="family-bank-details">
              <p className="font-bold flex items-center gap-2 text-sm"><Landmark className="h-4 w-4 text-primary" />Bank Transfer</p>
              {present(details.bankName) && <p>Bank: {details.bankName}</p>}
              {present(details.accountTitle) && <p>Account: {details.accountTitle}</p>}
              {present(details.accountNumber) && <p>Account No: {details.accountNumber}</p>}
              {present(details.iban) && <p>IBAN: {details.iban}</p>}
              {present(details.branchCode) && <p>Branch code: {details.branchCode}</p>}
              {present(details.additionalInstructions) && <p>{details.additionalInstructions}</p>}
            </div>
          )}
          {sent ? (
            <p className="text-success" data-testid="family-receipt-sent">{famText('receiptSent')}</p>
          ) : (
            <div className="space-y-2">
              <input ref={fileInput} type="file" accept={PROOF_TYPES.join(',')} className="hidden" data-testid="family-proof-input" onChange={(e) => pick(e.target.files?.[0])} />
              <Button type="button" variant="outline" className="w-full" onClick={() => fileInput.current?.click()}>
                <Upload className="mr-2 h-4 w-4" />{proof ? proof.name : famText('chooseReceipt')}
              </Button>
              <Button className="w-full" loading={upload.isPending} disabled={!proof} onClick={() => upload.mutate()}>{famText('sendReceipt')}</Button>
              {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
            </div>
          )}
        </>
      ) : (
        <p className="text-xs text-muted-foreground">{famText('payAtGym')}</p>
      )}
      <Link href="/payments" className="text-xs text-primary hover:underline">{famText('viewPayments')}</Link>
    </div>
  )
}
