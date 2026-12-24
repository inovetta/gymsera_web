'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Users } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/features/empty-state'
import { ErrorState } from '@/components/features/error-state'
import { FamilyInvitationCard } from '@/components/features/family-invitation-card'
import { familiesApi } from '@/lib/api/families'
import { useCursorList } from '@/lib/use-cursor-list'
import { famText, familyHref, listCountText, InboxInvitation } from '@/lib/families'

/** NEW-434: GET /me/family-invitations. Only invitations for the signed-in account appear. */
export default function FamilyInvitationsPage() {
  const list = useCursorList<InboxInvitation>(async (cursor) => {
    const r = await familiesApi.listInvitationsPage(undefined, { cursor, limit: 20 })
    return { ...r, items: r.invitations }
  })
  // The handled invitation leaves the list (reload from the first page), so its result is kept here.
  const [handled, setHandled] = useState<{ kind: 'accepted' | 'declined'; familyId?: string; businessId?: string; branchId?: string } | null>(null)
  const onHandled = (r: { kind: 'accepted' | 'declined'; invitation: InboxInvitation; familyId?: string }) => {
    setHandled({ kind: r.kind, familyId: r.familyId, businessId: r.invitation.businessId, branchId: r.invitation.branchId })
    void list.refresh()
  }
  const { items, meta, isLoading, error, canLoadMore, isLoadingMore } = list
  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">{famText('familyInvitations')}</h1>
      {isLoading ? <Skeleton className="h-28 rounded-xl" />
        : error ? <ErrorState error={error} what="your invitations" onRetry={() => list.refresh()} />
        : items.length === 0 && !meta.partial ? (
          <>
            {handled && <HandledNote handled={handled} />}
            <EmptyState icon={Users} title={famText('familyInvitations')} description={famText('noInvitations')} />
          </>
        ) : (
          <div className="space-y-3">
            {handled && <HandledNote handled={handled} />}
            {list.reloadedNotice && <p role="status" className="text-xs text-muted-foreground rounded-lg border bg-muted/40 p-3" data-testid="list-reloaded">{famText('listReloaded')}</p>}
            {meta.partial && <p role="status" className="text-xs text-muted-foreground rounded-lg border bg-muted/40 p-3" data-testid="list-partial">{famText('listPartial')}</p>}
            {items.map((i) => <FamilyInvitationCard key={i.id} invitation={i} onHandled={onHandled} />)}
            <div className="flex items-center justify-between pt-2" data-testid="invitations-paging">
              <span className="text-xs text-muted-foreground" data-testid="list-count">{listCountText(items.length, meta.total, meta.totalCapped)}</span>
              {canLoadMore && <Button size="sm" variant="outline" loading={isLoadingMore} onClick={() => list.more()}>{famText('showMore')}</Button>}
            </div>
          </div>
        )}
    </div>
  )
}

function HandledNote({ handled }: { handled: { kind: 'accepted' | 'declined'; familyId?: string; businessId?: string; branchId?: string } }) {
  return (
    <div role="status" className="text-sm rounded-lg border bg-muted/40 p-3 space-y-1" data-testid="invitation-handled">
      <p>{handled.kind === 'accepted' ? famText('acceptedBody') : famText('declinedBody')}</p>
      {handled.kind === 'accepted' && handled.familyId && (
        <Link className="text-primary hover:underline" href={familyHref({ id: handled.familyId, businessId: handled.businessId, branchId: handled.branchId })}>{famText('myFamily')}</Link>
      )}
    </div>
  )
}
