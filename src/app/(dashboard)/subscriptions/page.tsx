'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CreditCard } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { SubscriptionCard } from '@/components/features/subscription-card'
import { EmptyState } from '@/components/features/empty-state'
import { ErrorState } from '@/components/features/error-state'
import { meApi } from '@/lib/api/me'

export default function SubscriptionsPage() {
  const [statusFilter, setStatusFilter] = useState('')

  const { data, isLoading, error: loadError, refetch } = useQuery({
    queryKey: ['my-subscriptions', statusFilter],
    queryFn: () => meApi.getSubscriptions({ status: statusFilter || undefined, limit: 50 }),
  })

  const subscriptions = data?.data?.memberships || []

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">My Subscriptions</h1>
          <p className="text-muted-foreground mt-1">Manage your gym memberships</p>
        </div>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v === 'ALL' ? '' : v)}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="FROZEN">Frozen</SelectItem>
            <SelectItem value="EXPIRED">Expired</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
        </div>
      ) : loadError ? (
        <ErrorState error={loadError} what="your subscriptions" onRetry={() => refetch()} />
      ) : subscriptions.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No subscriptions yet"
          description="Join a gym to start your fitness journey. Browse our listed gyms and pick a membership plan."
          actionLabel="Find a Gym"
          actionHref="/gyms"
        />
      ) : (
        <div className="space-y-4">
          {subscriptions.map((sub) => (
            <SubscriptionCard key={sub.id} subscription={sub} />
          ))}
        </div>
      )}
    </div>
  )
}
