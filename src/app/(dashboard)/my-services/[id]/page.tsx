'use client'

import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Dumbbell } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/features/empty-state'
import { ErrorState } from '@/components/features/error-state'
import { ServiceInvoiceLines } from '@/components/features/service-invoice-lines'
import { isRouteNotLive, servicesApi } from '@/lib/api/services'
import { formatAmount } from '@/lib/pricing'
import { SERVICE_COPY } from '@/lib/services'
import { formatDate } from '@/lib/utils'

/** NEW-433: one purchase and its invoice. `GET /me/services/:id` is contracted but not live yet. */
export default function MyServiceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['my-service', id],
    queryFn: () => servicesApi.getMine(id),
    enabled: !!id,
    retry: false,
  })

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Service details</h1>
      {isLoading ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : error && isRouteNotLive(error) ? (
        <EmptyState icon={Dumbbell} title="Not available yet" description={SERVICE_COPY.notYet} />
      ) : error ? (
        <ErrorState error={error} what="this service" onRetry={() => refetch()} />
      ) : data?.purchase ? (
        <Card>
          <CardContent className="p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium">{[data.purchase.serviceName, data.purchase.optionName].filter(Boolean).join(' — ') || 'Service'}</p>
              <Badge variant="outline">{data.purchase.status}</Badge>
            </div>
            <p className="text-sm">{formatAmount(data.purchase.amount, data.purchase.currency)}</p>
            {data.purchase.periodStart && data.purchase.periodEnd && (
              <p className="text-xs text-muted-foreground">{formatDate(data.purchase.periodStart)} – {formatDate(data.purchase.periodEnd)}</p>
            )}
            {typeof data.purchase.remainingSessions === 'number' && (
              <p className="text-xs text-muted-foreground">{data.purchase.remainingSessions} sessions left</p>
            )}
            {data.purchase.status === 'PENDING' && <p className="text-xs text-muted-foreground">{SERVICE_COPY.payAtReception}</p>}
            {data.invoice && <ServiceInvoiceLines invoice={data.invoice} />}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
