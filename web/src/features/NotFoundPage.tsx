import { Compass } from 'lucide-react'
import { Page } from '../components/layout/Page'
import { EmptyState } from '../components/ui/EmptyState'
import { ButtonLink } from '../components/ui/Button'

export function NotFoundPage() {
  return (
    <Page>
      <EmptyState
        className="py-24"
        icon={<Compass size={20} />}
        title="This page doesn’t exist"
        action={
          <ButtonLink to="/" variant="primary">
            Go home
          </ButtonLink>
        }
      >
        The link may be old, or the page has moved.
      </EmptyState>
    </Page>
  )
}
