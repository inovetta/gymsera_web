'use client'

import { useState } from 'react'
import { QrCode, MapPin } from 'lucide-react'
import { MemberSubscription } from '@/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatCalendarDate, formatDuration } from '@/lib/utils'
import { SubscriptionActions, SubscriptionLifecycleNotes, SubscriptionProgress } from '@/components/features/subscription-lifecycle'
import Link from 'next/link'
import { cn } from '@/lib/utils'

interface SubscriptionCardProps {
  subscription: MemberSubscription
}

const statusColors: Record<string, string> = {
  ACTIVE: 'success',
  FROZEN: 'warning',
  EXPIRED: 'secondary',
  CANCELLED: 'secondary',
  PENDING: 'warning',
}

export function SubscriptionCard({ subscription }: SubscriptionCardProps) {
  // subscriptionId is the tenant-database MemberSubscription UUID (from the member subscription index.subscriptionId).
  // Fall back to id for responses that are already MemberSubscription records.
  const memberSubscriptionId = subscription.subscriptionId ?? subscription.id
  const plan = subscription.membershipPlan
  const branch = subscription.branch
  const status = subscription.status

  const isActive = status === 'ACTIVE'
  const isFrozen = status === 'FROZEN'
  const isPending = status.startsWith('PENDING')

  return (
    <Card className={cn('overflow-hidden', isActive && 'border-success/30')}>
      {isActive && <div className="h-1 bg-gradient-to-r from-success to-emerald-400" />}
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-base">{plan?.name || subscription.planName || 'Membership Plan'}</h3>
              <Badge variant={statusColors[status] as 'success' | 'warning' | 'secondary' || 'secondary'}>
                {status}
              </Badge>
            </div>
            {(branch || subscription.businessName) && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="h-3 w-3" />
                {branch?.branchName ?? subscription.businessName}
              </div>
            )}
          </div>
          {plan && (
            <div className="text-right">
              <p className="font-semibold text-primary">
                {formatDuration(plan.durationType, plan.durationValue)}
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          {/* BUG-31: a pending request starts on the day the host approves it (app P7a). */}
          {isPending ? (
            <div className="col-span-2">
              <p className="text-xs text-muted-foreground">Dates</p>
              <p className="text-sm font-medium">Starts when the host approves</p>
            </div>
          ) : (
            <>
              <div>
                <p className="text-xs text-muted-foreground">Start Date</p>
                <p className="text-sm font-medium">{formatCalendarDate(subscription.startDate)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Expires on</p>
                <p className="text-sm font-semibold">{formatCalendarDate(subscription.endDate)}</p>
              </div>
            </>
          )}
          {subscription.remainingVisits !== undefined && (
            <div>
              <p className="text-xs text-muted-foreground">Visits Left</p>
              <p className="text-sm font-semibold">{subscription.remainingVisits}</p>
            </div>
          )}
        </div>

        {!isPending && (
          <div className="mb-4">
            <SubscriptionProgress subscription={subscription} />
          </div>
        )}

        <div className="mb-3">
          <SubscriptionLifecycleNotes subscription={subscription} />
        </div>

        <div className="space-y-2">
          {(isActive || isFrozen) && (
            <Link href={`/subscriptions/${memberSubscriptionId}`}>
              <Button size="sm" variant="outline" className="gap-1">
                <QrCode className="h-3 w-3" />
                QR Code
              </Button>
            </Link>
          )}
          <SubscriptionActions subscription={subscription} subscriptionId={memberSubscriptionId} />
        </div>
      </CardContent>
    </Card>
  )
}
