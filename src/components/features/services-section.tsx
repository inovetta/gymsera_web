'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Dumbbell } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState, statusOf } from '@/components/features/error-state'
import { ServiceQuoteDialog } from '@/components/features/service-quote-dialog'
import { useAuth } from '@/hooks/use-auth'
import { servicesApi } from '@/lib/api/services'
import { formatAmount } from '@/lib/pricing'
import { ServiceOffer, ServiceOption, serviceTypeLabel } from '@/lib/services'

/**
 * NEW-433: additional services of one branch (personal training, class packs, lockers…). `GET /services` needs a
 * signed-in member (the server authenticates the route), so a logged-out visitor sees a short sign-in line and
 * nothing is requested. Prices are the server's; the per-month figure shows only when `effectiveMonthly` is not null.
 * A branch with no services, or an answer the member cannot act on, shows nothing at all.
 */
export function ServicesSection({ branchId, branchName, returnTo }: { branchId: string; branchName: string; returnTo?: string }) {
  const { isAuthenticated } = useAuth()
  const [picked, setPicked] = useState<{ service: ServiceOffer; option: ServiceOption } | null>(null)

  const query = useQuery({
    queryKey: ['branch-services', branchId],
    queryFn: () => servicesApi.list(branchId),
    enabled: isAuthenticated && !!branchId,
    retry: false,
  })

  if (!isAuthenticated) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="services-login-hint">
        <Link href={`/auth/login${returnTo ? `?from=${returnTo}` : ''}`} className="text-primary hover:underline">Log in</Link>{' '}
        to see the extra services at this branch.
      </p>
    )
  }
  if (query.isLoading) return <Skeleton className="h-28 rounded-xl" aria-label="Loading services…" />
  if (query.isError) {
    const status = statusOf(query.error)
    // Only a failure that can succeed later is shown; a 4xx answer means there is nothing for this member to see.
    return status === null || status >= 500
      ? <ErrorState error={query.error} what="the services" onRetry={() => query.refetch()} compact />
      : null
  }
  const services = query.data?.services ?? []
  if (services.length === 0) return null

  return (
    <div data-testid="services-section">
      <h2 className="text-lg font-bold flex items-center gap-2 mb-1"><Dumbbell className="h-5 w-5 text-primary" /> Services</h2>
      <p className="text-sm text-muted-foreground mb-4">Extra services at {branchName}. You pay at the gym&apos;s reception.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {services.map((service) => (
          <div key={service.id} className="rounded-2xl border bg-white p-5 space-y-3" data-testid={`service-${service.id}`}>
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold">{service.name}</h3>
              <Badge variant="outline" className="text-xs shrink-0">{serviceTypeLabel(service.serviceType)}</Badge>
            </div>
            {service.description && <p className="text-sm text-muted-foreground">{service.description}</p>}
            <ul className="space-y-2">
              {service.pricingOptions.map((option) => (
                <li key={option.id} className="flex items-center justify-between gap-3 rounded-xl bg-muted px-3 py-2 text-sm" data-testid={`service-option-${option.id}`}>
                  <div className="min-w-0">
                    <p className="font-medium">{option.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {[option.durationLabel, option.sessionCount ? `${option.sessionCount} sessions` : null, option.trainerName ? `with ${option.trainerName}` : null].filter(Boolean).join(' · ')}
                    </p>
                    {option.effectiveMonthly !== null && option.effectiveMonthly !== undefined && option.effectiveMonthly !== '' && (
                      <p className="text-xs text-muted-foreground" data-testid="service-effective-monthly">
                        {formatAmount(option.effectiveMonthly, option.currency)} a month
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <p className="font-bold">{formatAmount(option.price, option.currency)}</p>
                    <Button size="sm" onClick={() => setPicked({ service, option })}>Buy</Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {picked && (
        <ServiceQuoteDialog
          open
          onOpenChange={(o) => { if (!o) setPicked(null) }}
          title="Confirm service"
          summary={[
            { label: 'Service', value: picked.service.name },
            { label: 'Option', value: picked.option.label },
            { label: 'Branch', value: branchName },
          ]}
          queryKey={[picked.service.id, picked.option.id, branchId]}
          getQuote={() => servicesApi.quote({ serviceId: picked.service.id, optionId: picked.option.id, branchId })}
          submit={(body) => servicesApi.purchase(picked.service.id, body)}
          currency={picked.option.currency}
        />
      )}
    </div>
  )
}

/** The gym page: services of one branch at a time (they are per-branch offers). One branch shows at once; several get a picker. */
export function GymServicesSection({ branches, returnTo }: { branches: Array<{ id: string; branchName: string }>; returnTo?: string }) {
  const [chosen, setChosen] = useState<string | null>(null)
  if (branches.length === 0) return null
  const branch = branches.find((b) => b.id === chosen) ?? branches[0]
  return (
    <div className="space-y-3">
      {branches.length > 1 && (
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Services at</span>
          <select
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            value={branch.id}
            onChange={(e) => setChosen(e.target.value)}
            data-testid="services-branch-picker"
          >
            {branches.map((b) => <option key={b.id} value={b.id}>{b.branchName}</option>)}
          </select>
        </label>
      )}
      <ServicesSection key={branch.id} branchId={branch.id} branchName={branch.branchName} returnTo={returnTo} />
    </div>
  )
}
