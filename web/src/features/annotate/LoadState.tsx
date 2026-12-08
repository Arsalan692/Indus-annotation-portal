import type { ReactNode } from 'react'
import { RotateCw, WifiOff } from 'lucide-react'
import { Page } from '../../components/layout/Page'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { FullPageSpinner } from '../../components/ui/Spinner'
import { usePortalData } from '../../app/portalData'

/** Loading and error screens while the image list and answers load. Null once everything is ready. */
export function useLoadGate(): ReactNode | null {
  const { status, error, retry } = usePortalData()
  if (status === 'loading') return <FullPageSpinner label="Loading samples" />
  if (status === 'error')
    return (
      <Page>
        <EmptyState
          className="py-24"
          icon={<WifiOff size={20} />}
          title="The samples couldn’t be loaded"
          action={
            <Button variant="primary" icon={<RotateCw size={16} />} onClick={retry}>
              Try again
            </Button>
          }
        >
          {error}
        </EmptyState>
      </Page>
    )
  return null
}
