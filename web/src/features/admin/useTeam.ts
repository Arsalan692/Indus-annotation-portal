import { useCallback, useEffect, useState } from 'react'
import { teamStore } from '../../store'
import type { TeamMember } from '../../store/types'

/** The team list for admins, with a reload. `available` is false in test mode (no shared database). */
export function useTeam(enabled: boolean) {
  const [members, setMembers] = useState<TeamMember[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    if (!enabled || !teamStore) return
    let alive = true
    teamStore
      .list()
      .then((m) => {
        if (!alive) return
        setMembers(m)
        setError(null)
      })
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Could not load the team.'))
    return () => {
      alive = false
    }
  }, [enabled, nonce])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  return { available: !!teamStore, members, error, reload }
}
