import { Navigate } from 'react-router-dom'
import { PartyPopper } from 'lucide-react'
import { Page } from '../../components/layout/Page'
import { EmptyState } from '../../components/ui/EmptyState'
import { ButtonLink } from '../../components/ui/Button'
import { usePortalData } from '../../app/portalData'
import { useSession } from '../../app/session'
import { nextFree } from '../../lib/pool'
import { useLoadGate } from './LoadState'

/**
 * "Continue labelling": first your own unfinished draft (oldest first), otherwise the next sample
 * nobody has started. When everything is taken, says so.
 */
export function AnnotateIndexPage() {
  const portal = usePortalData()
  const { session } = useSession()
  const gate = useLoadGate()
  if (gate) return gate
  if (!session) return null

  const myDrafts = portal.order.filter((c) => {
    const a = portal.annotationByCode.get(c)
    return a && a.status === 'draft' && a.annotatorId === session.userId
  })
  const target = myDrafts[0] ?? nextFree(portal.order, portal.annotationByCode)
  if (target) return <Navigate to={`/annotate/${target}`} replace />

  return (
    <Page>
      <EmptyState
        className="py-24"
        icon={<PartyPopper size={20} />}
        title="Every sample has been taken"
        action={<ButtonLink to="/" variant="primary">Back to home</ButtonLink>}
      >
        All {portal.order.length} samples are labelled or being finished by a colleague. Thank you.
      </EmptyState>
    </Page>
  )
}
