'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Dumbbell } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/features/empty-state'
import { ErrorState } from '@/components/features/error-state'
import { ServiceQuoteDialog } from '@/components/features/service-quote-dialog'
import { isRouteNotLive, servicesApi } from '@/lib/api/services'
import { formatAmount } from '@/lib/pricing'
import { ServicePurchase, SERVICE_COPY } from '@/lib/services'
import { formatDate } from '@/lib/utils'

const statusBadge: Record<string, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  ACTIVE: 'success', PENDING: 'warning', FAILED: 'destructive', CANCELLED: 'secondary', EXPIRED: 'secondary',
}

/** NEW-433: My services. `GET /me/services` is contracted but not live yet: until it is, the page says so cleanly. */
export default function MyServicesPage() {
  const [renewing, setRenewing] = useState<ServicePurchase | null>(null)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['my-services'],
    queryFn: () => servicesApi.listMine({ limit: 50 }),
    retry: false,
  })

  const notLive = !!error && isRouteNotLive(error)
  const purchases = data?.purchases ?? []

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">My Services</h1>
        <p className="text-muted-foreground mt-1">Personal training, class packs and other extras you bought</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : notLive ? (
        <EmptyState icon={Dumbbell} title="Not available yet" description={SERVICE_COPY.notYet} />
      ) : error ? (
        <ErrorState error={error} what="your services" onRetry={() => refetch()} />
      ) : purchases.length === 0 ? (
        <EmptyState icon={Dumbbell} title="No services yet" description="Services you buy at a gym appear here." actionLabel="Browse gyms" actionHref="/gyms" />
      ) : (
        <div className="space-y-3">
          {purchases.map((p) => (
            <Card key={p.id} data-testid={`my-service-${p.id}`}>
              <CardContent className="p-5 flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <Link href={`/my-services/${p.id}`} className="font-medium text-sm hover:underline">
                    {[p.serviceName, p.optionName].filter(Boolean).join(' — ') || 'Service'}
                  </Link>
                  {(p.branchName || p.trainerName) && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {[p.branchName, p.trainerName ? `with ${p.trainerName}` : null].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  {p.periodStart && p.periodEnd && (
                    <p className="text-xs text-muted-foreground mt-0.5">{formatDate(p.periodStart)} – {formatDate(p.periodEnd)}</p>
                  )}
                  {typeof p.remainingSessions === 'number' && (
                    <p className="text-xs text-muted-foreground">{p.remainingSessions} sessions left</p>
                  )}
                  {p.status === 'PENDING' && <p className="text-xs text-muted-foreground mt-1">{SERVICE_COPY.payAtReception}</p>}
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <p className="font-bold">{formatAmount(p.amount, p.currency)}</p>
                  <Badge variant={statusBadge[p.status] || 'secondary'} className="text-xs">{p.status}</Badge>
                  {p.allowedActions?.renew?.allowed && (
                    <div><Button size="sm" variant="outline" onClick={() => setRenewing(p)}>Renew</Button></div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {renewing && (
        <ServiceQuoteDialog
          open
          onOpenChange={(o) => { if (!o) setRenewing(null) }}
          title="Renew service"
          summary={[{ label: 'Service', value: [renewing.serviceName, renewing.optionName].filter(Boolean).join(' — ') || 'Service' }]}
          queryKey={['renew', renewing.id, renewing.optionId]}
          getQuote={() => servicesApi.renewQuote(renewing.id, renewing.optionId)}
          submit={(body) => servicesApi.renew(renewing.id, body)}
          confirmLabel="Request renewal"
          currency={renewing.currency}
        />
      )}
    </div>
  )
}
