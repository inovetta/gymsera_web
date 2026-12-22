import Link from 'next/link'
import { genderProfileHref, genderText } from '@/lib/account-gender'

/**
 * Account gender (PR #286): the server now lists plans for women and men to a signed-in visitor whose account has
 * no gender (`profileGenderMissing: true`), and asks for the gender when they buy. This tells them where to set it,
 * and brings them back to this page afterwards. Nothing here decides who may buy.
 */
export function ProfileGenderNote({ returnTo }: { returnTo?: string }) {
  return (
    <p className="text-sm mb-5 rounded-lg border bg-muted/40 px-3 py-2 break-words" data-testid="profile-gender-note">
      {genderText('browseNote')}{' '}
      <Link href={genderProfileHref(returnTo)} className="font-medium text-primary underline">{genderText('browseNoteAction')}</Link>
    </p>
  )
}
