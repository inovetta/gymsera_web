'use client'

import Link from 'next/link'
import { Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/features/empty-state'
import { ErrorState } from '@/components/features/error-state'
import { familiesApi } from '@/lib/api/families'
import { useCursorList } from '@/lib/use-cursor-list'
import { famText, familyHref, listCountText, FamilyView } from '@/lib/families'

const PAGE_SIZE = 10

/**
 * NEW-434: My family. GET /me/families lists every family where the caller is the payer or an accepted member, any state,
 * newest first, with plan, gym, payer name, role and paging. Everything shown is what the server sent.
 */
export default function FamiliesPage() {
  const list = useCursorList<FamilyView>(async (cursor) => {
    const r = await familiesApi.listFamilies({ cursor, limit: PAGE_SIZE })
    return { ...r, items: r.families }
  })
  const { items: families, meta, isLoading, error, canLoadMore, isLoadingMore } = list
  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{famText('myFamily')}</h1>
        <Link href="/traveler/family-invitations" className="text-sm text-primary hover:underline">{famText('familyInvitations')}</Link>
      </div>
      {isLoading ? <Skeleton className="h-24 rounded-xl" />
        : error ? <ErrorState error={error} what="your families" onRetry={() => list.refresh()} />
        : families.length === 0 && !meta.partial ? <EmptyState icon={Users} title={famText('myFamily')} description="Start a family plan from a gym's plans." actionLabel="Browse gyms" actionHref="/gyms" />
        : (
          <div className="space-y-3">
            {list.reloadedNotice && <p role="status" className="text-xs text-muted-foreground rounded-lg border bg-muted/40 p-3" data-testid="list-reloaded">{famText('listReloaded')}</p>}
            {meta.partial && <p role="status" className="text-xs text-muted-foreground rounded-lg border bg-muted/40 p-3" data-testid="list-partial">{famText('listPartial')}</p>}
            {families.map((f) => (
              <Card key={String(f.id)} data-testid={`family-${f.id}`}>
                <CardContent className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={familyHref(f)} className="font-medium text-sm hover:underline">
                      {f.planName || famText('planTitle')}{f.branchName ? ` · ${f.branchName}` : ''}
                    </Link>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {[f.role === 'MEMBER' ? famText('roleMember') : f.role === 'PAYER' ? famText('rolePayer') : null,
                        f.role === 'MEMBER' && f.primaryName ? `${famText('payerIs')}: ${f.primaryName}` : null,
                        typeof f.memberCount === 'number' ? `${f.memberCount} ${famText('members')}` : null].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <Badge variant="outline" data-testid={`family-${f.id}-state`}>{f.isDraft ? famText('draft') : f.state}</Badge>
                </CardContent>
              </Card>
            ))}
            <div className="flex items-center justify-between pt-2" data-testid="families-paging">
              <span className="text-xs text-muted-foreground" data-testid="list-count">{listCountText(families.length, meta.total, meta.totalCapped)}</span>
              {canLoadMore && <Button size="sm" variant="outline" loading={isLoadingMore} onClick={() => list.more()}>{famText('showMore')}</Button>}
            </div>
          </div>
        )}
    </div>
  )
}
