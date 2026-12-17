'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { QrCode } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { QRCodeDisplay } from '@/components/features/qr-code-display'
import { familiesApi } from '@/lib/api/families'
import { resolveApiError } from '@/lib/api/error-copy'
import { famText, FamilyDetail, FamilyMemberRow, familyRouteNotLive } from '@/lib/families'

/**
 * NEW-434: "My family" once the family exists: members, one QR per person (each QR belongs to exactly one person),
 * regenerate, and cancel the whole family. State and every permission come from the server's `allowedActions`.
 */
export function FamilyView({ familyId, detail, onChanged }: { familyId: string; detail: FamilyDetail; onChanged: () => void }) {
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const cancel = useMutation({
    mutationFn: () => familiesApi.cancel(familyId, reason.trim()),
    onSuccess: () => { setCancelling(false); setNotice(null); onChanged() },
    onError: (err) => setNotice(familyRouteNotLive(err) ? famText('notAvailable') : resolveApiError(err).message),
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
          {detail.members.map((m) => <MemberRow key={m.familyMemberId} familyId={familyId} member={m} />)}
        </ul>
      </section>

      {canCancel && (
        <section className="space-y-3 border-t pt-4">
          {!cancelling ? (
            <Button variant="outline" onClick={() => setCancelling(true)} data-testid="family-cancel-open">{famText('cancelFamily')}</Button>
          ) : (
            <div className="space-y-3" data-testid="family-cancel-form">
              <p className="text-sm text-muted-foreground">{famText('cancelWarn')}</p>
              <label className="text-sm font-medium" htmlFor="family-cancel-reason">{famText('cancelReason')}</label>
              <Textarea id="family-cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setCancelling(false)}>{famText('keep')}</Button>
                <Button variant="destructive" loading={cancel.isPending} disabled={reason.trim().length === 0} onClick={() => cancel.mutate()}>{famText('confirmCancel')}</Button>
              </div>
            </div>
          )}
          {notice && <p role="alert" className="text-sm text-destructive">{notice}</p>}
        </section>
      )}
    </div>
  )
}

function MemberRow({ familyId, member }: { familyId: string; member: FamilyMemberRow }) {
  const [token, setToken] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fail = (err: unknown) => setError(familyRouteNotLive(err) ? famText('notAvailable') : resolveApiError(err).message)

  const show = useMutation({
    mutationFn: () => familiesApi.getQr(familyId, member.familyMemberId),
    onSuccess: (r) => { setToken(r.qrToken); setError(null) },
    onError: fail,
  })
  const regenerate = useMutation({
    mutationFn: () => familiesApi.regenerateQr(familyId, member.familyMemberId),
    onSuccess: (r) => { setToken(r.qrToken ?? null); setError(null) },
    onError: fail,
  })

  // The server decides who may see or regenerate a code; when it sends no flag the buttons simply are not offered.
  const canQr = member.allowedActions?.qr?.allowed === true
  const canRegen = member.allowedActions?.regenerateQr?.allowed === true

  return (
    <li className="rounded-xl border bg-white p-4 space-y-3" data-testid={`family-member-${member.familyMemberId}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium text-sm">{member.displayName || '—'}</p>
          {member.relationship && <p className="text-xs text-muted-foreground">{member.relationship}</p>}
        </div>
        <Badge variant="secondary" className="text-xs">{member.status || member.state}</Badge>
      </div>
      {(canQr || canRegen) && (
        <div className="flex flex-wrap gap-2">
          {canQr && <Button size="sm" variant="outline" className="gap-1" loading={show.isPending} onClick={() => show.mutate()}><QrCode className="h-3.5 w-3.5" aria-hidden="true" />{famText('showQr')}</Button>}
          {canRegen && <Button size="sm" variant="outline" loading={regenerate.isPending} onClick={() => regenerate.mutate()}>{famText('regenerateQr')}</Button>}
        </div>
      )}
      {canRegen && <p className="text-xs text-muted-foreground">{famText('regenerateWarn')}</p>}
      {token && <QRCodeDisplay qrCode={token} memberName={member.displayName} />}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </li>
  )
}
