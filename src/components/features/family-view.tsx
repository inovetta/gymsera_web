'use client'

import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { QrCode } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { QRCodeDisplay } from '@/components/features/qr-code-display'
import { familiesApi } from '@/lib/api/families'
import { resolveApiError } from '@/lib/api/error-copy'
import { FAMILY_COPY, famText, FamilyView as FamilyViewRow, FamilyDetail, FamilyMemberRow } from '@/lib/families'

/**
 * NEW-434: "My family" once the family exists: members, one QR per person (each QR belongs to exactly one person),
 * and cancel the whole family. State and every permission come from the server's `allowedActions`.
 */
export function FamilyView({ familyId, detail, onChanged, organizationId }: { familyId: string; detail: FamilyDetail; onChanged: () => void; organizationId?: string }) {
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const cancel = useMutation({
    mutationFn: () => familiesApi.cancel(familyId, reason.trim(), organizationId),
    onSuccess: () => { setCancelling(false); setNotice(null); onChanged() },
    onError: (err) => setNotice(resolveApiError(err).message),
  })
  const canCancel = detail.allowedActions?.cancel?.allowed === true

  return (
    <div className="space-y-6" data-testid="family-view">
      <div className="flex items-center gap-3">
        <Badge variant="outline" data-testid="family-state">{detail.family?.state}</Badge>
        {detail.family?.planName && <span className="text-sm text-muted-foreground">{detail.family.planName}{detail.family.branchName ? ` · ${detail.family.branchName}` : ''}</span>}
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold">{famText('members')}</h2>
        <ul className="space-y-3">
          {(detail.members ?? []).map((m) => <MemberRow key={m.familyMemberId} familyId={familyId} member={m} organizationId={organizationId} />)}
        </ul>
      </section>

      {canCancel && (
        <section className="space-y-3 border-t pt-4">
          {!cancelling ? (
            <Button variant="outline" onClick={() => setCancelling(true)} data-testid="family-cancel-open">{famText('cancelFamily')}</Button>
          ) : (
            <div className="space-y-3" data-testid="family-cancel-form">
              <p className="text-sm text-muted-foreground">{famText('cancelWarn')} {famText('cancelMin')}</p>
              <label className="text-sm font-medium" htmlFor="family-cancel-reason">{famText('cancelReason')}</label>
              <Textarea id="family-cancel-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setCancelling(false)}>{famText('keep')}</Button>
                <Button variant="destructive" loading={cancel.isPending} disabled={reason.trim().length < 10} onClick={() => cancel.mutate()}>{famText('confirmCancel')}</Button>
              </div>
            </div>
          )}
          {notice && <p role="alert" className="text-sm text-destructive">{notice}</p>}
        </section>
      )}
    </div>
  )
}

const QR_MIN_REFRESH_MS = 10_000
const QR_DEFAULT_REFRESH_MS = 50_000
/** Ask again just before the code expires (server sends expiresIn in seconds), never faster than every 10 s. */
export function qrRefreshMs(expiresIn?: number): number {
  return typeof expiresIn === 'number' && expiresIn > 0 ? Math.max(QR_MIN_REFRESH_MS, Math.round(expiresIn * 1000 * 0.85)) : QR_DEFAULT_REFRESH_MS
}

/** Show-QR button and the rotating code for ONE person. The code rotates about every 60 s, so we ask again a little earlier. */
export function FamilyQrPanel({ familyId, memberId, name, organizationId }: { familyId: string; memberId: string; name?: string; organizationId?: string }) {
  const [shown, setShown] = useState(false)
  const qr = useQuery({
    queryKey: ['family-qr', familyId, memberId],
    queryFn: () => familiesApi.getQr(familyId, memberId, organizationId),
    enabled: shown,
    refetchInterval: (query) => qrRefreshMs(query.state.data?.expiresIn),
    retry: false,
  })
  const failure = qr.error ? resolveApiError(qr.error).message : null
  const token = qr.data?.qrCode ?? qr.data?.qrToken ?? null
  return (
    <div className="space-y-3">
      {!shown && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" className="gap-1" onClick={() => setShown(true)}><QrCode className="h-3.5 w-3.5" aria-hidden="true" />{famText('showQr')}</Button>
        </div>
      )}
      {token && <QRCodeDisplay qrCode={token} memberName={name} />}
      {failure && <p role="alert" className="text-xs text-destructive">{failure}</p>}
    </div>
  )
}

/** What a MEMBER (not the payer) sees: their own family row from the list, and their own QR. */
export function FamilyMemberView({ familyId, row, organizationId }: { familyId: string; row: FamilyViewRow; organizationId?: string }) {
  // The server decides whether the caller's own QR may be shown and why not; nothing is guessed.
  const qr = row.allowedActions?.qr
  const qrAllowed = qr?.allowed === true
  const reasonKey = (qr?.reasonCode ? `qrReason_${qr.reasonCode}` : '') as keyof typeof FAMILY_COPY
  const reasonText = reasonKey && FAMILY_COPY[reasonKey] ? famText(reasonKey) : famText('memberQrUnavailable')
  return (
    <div className="rounded-2xl border bg-white p-5 space-y-3" data-testid="family-member-view">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{row.planName || famText('planTitle')}{row.branchName ? ` · ${row.branchName}` : ''}</p>
          {row.primaryName && <p className="text-xs text-muted-foreground">{famText('payerIs')}: {row.primaryName}</p>}
        </div>
        <Badge variant="secondary" className="text-xs">{row.state}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">{famText('memberViewHint')}</p>
      {qrAllowed && row.myFamilyMemberId
        ? <FamilyQrPanel familyId={familyId} memberId={row.myFamilyMemberId} organizationId={organizationId || row.organizationId} />
        : <p className="text-xs text-muted-foreground" data-testid="member-qr-unavailable">{reasonText}</p>}
    </div>
  )
}

function MemberRow({ familyId, member, organizationId }: { familyId: string; member: FamilyMemberRow; organizationId?: string }) {
  const canQr = member.allowedActions?.qr?.allowed === true

  return (
    <li className="rounded-xl border bg-white p-4 space-y-3" data-testid={`family-member-${member.familyMemberId}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium text-sm">{member.displayName || '—'}</p>
          {member.relationship && <p className="text-xs text-muted-foreground">{member.relationship}</p>}
        </div>
        <Badge variant="secondary" className="text-xs">{member.status || member.state}</Badge>
      </div>
      {canQr && <FamilyQrPanel familyId={familyId} memberId={member.familyMemberId} name={member.displayName} organizationId={organizationId} />}
    </li>
  )
}
