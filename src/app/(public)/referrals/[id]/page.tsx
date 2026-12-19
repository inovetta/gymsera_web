import type { Metadata } from 'next'
import { ReferralInvitation } from '@/components/features/referral-invitation'

export const metadata: Metadata = {
  title: 'You have been invited to GymsEra',
  description: 'A friend invited you to join a gym on GymsEra. Sign up or log in with the invited email address to see your referral offer.',
  robots: { index: false, follow: false },
}

export default async function ReferralInvitationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ReferralInvitation invitationId={id} />
}
