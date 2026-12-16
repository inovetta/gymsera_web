import Link from 'next/link'

/**
 * NEW-432 audience: the server lists Everyone plans only for a signed-in visitor whose profile has no gender
 * (`profileGenderMissing: true`). This tells them why, and where to fix it. Nothing here decides who may buy.
 */
export function ProfileGenderNote() {
  return (
    <p className="text-sm mb-5 rounded-lg border bg-muted/40 px-3 py-2" data-testid="profile-gender-note">
      You are seeing plans for everyone only.{' '}
      <Link href="/profile" className="font-medium text-primary underline">Complete your profile</Link>{' '}
      to see the plans for women or men that you can buy.
    </p>
  )
}
