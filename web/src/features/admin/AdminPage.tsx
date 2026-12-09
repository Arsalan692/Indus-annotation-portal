import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ShieldCheck, UserMinus, UserPlus, Users } from 'lucide-react'
import { Page, PageHeader } from '../../components/layout/Page'
import { Badge } from '../../components/ui/Badge'
import { Banner } from '../../components/ui/Banner'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/Dialog'
import { EmptyState } from '../../components/ui/EmptyState'
import { Skeleton } from '../../components/ui/Spinner'
import { useToast } from '../../components/ui/toastContext'
import { useSession } from '../../app/session'
import { usePortalData } from '../../app/portalData'
import { useLoadGate } from '../annotate/LoadState'
import { teamProgress } from '../../lib/teamProgress'
import { easeOut } from '../../lib/motion'
import { relativeTime } from '../../lib/time'
import { teamStore } from '../../store'
import type { TeamMember } from '../../store/types'
import { useTeam } from './useTeam'
import { AnnotatorProgress } from './AnnotatorProgress'
import { ExportMenu } from './ExportMenu'

const row = {
  layout: 'position' as const,
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, x: 12 },
  transition: { duration: 0.25, ease: easeOut },
}

export function AdminPage() {
  const gate = useLoadGate()
  return gate ?? <AdminContent />
}

function AdminContent() {
  const { session } = useSession()
  const portal = usePortalData()
  const toast = useToast()
  const { available, members, error, reload } = useTeam(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [removing, setRemoving] = useState<TeamMember | null>(null)

  const pending = members?.filter((m) => !m.active) ?? []
  const team = members?.filter((m) => m.active) ?? []
  const answers = useMemo(() => [...portal.annotationByCode.values()], [portal.annotationByCode])
  const progress = useMemo(
    () => teamProgress(answers, (members ?? []).filter((m) => m.active).map((m) => ({ id: m.id, name: m.name }))),
    [answers, members],
  )

  async function setAccess(m: TeamMember, active: boolean) {
    if (!teamStore) return
    setBusyId(m.id)
    try {
      await teamStore.setActive(m.id, active)
      toast(active ? { title: `${m.name} approved`, description: 'They can sign in and start labelling.' } : { title: `${m.name}’s access removed`, tone: 'info' })
      reload()
    } catch (e) {
      toast({ tone: 'warn', title: 'That didn’t work', description: e instanceof Error ? e.message : undefined })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Page wide>
      <PageHeader
        eyebrow="Admin"
        title="Team and data"
        description="Progress per annotator, the data download, and who can label."
        actions={portal.manifest && <ExportMenu manifest={portal.manifest} answers={answers} />}
      />

      <AnnotatorProgress rows={progress} total={portal.order.length} meId={session?.userId} />

      {!available ? (
        <Banner tone="info" title="Test mode">
          Approvals and the team list need the shared database. Switch on Supabase in <code>web/.env.local</code>.
        </Banner>
      ) : error ? (
        <Banner tone="warn" title="The team list couldn’t be loaded" action={<Button size="sm" onClick={reload}>Try again</Button>}>
          {error}
        </Banner>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Waiting for approval */}
          <section aria-labelledby="pending-title" className="rounded-[20px] border border-line bg-surface shadow-card">
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h2 id="pending-title" className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                  <UserPlus size={16} className="text-muted" aria-hidden /> Waiting for approval
                </h2>
                <p className="text-[13px] text-muted">New sign-ups can’t see anything until you approve them.</p>
              </div>
              {members && pending.length > 0 && <Badge tone="warn">{pending.length}</Badge>}
            </header>
            {!members ? (
              <ListSkeleton />
            ) : pending.length === 0 ? (
              <EmptyState icon={<Check size={20} />} title="No one is waiting">
                When a doctor creates an account, it appears here for approval.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                <AnimatePresence initial={false}>
                  {pending.map((m) => (
                    <motion.li key={m.id} {...row} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                      <Person m={m} note={`signed up ${relativeTime(m.createdAt)}`} />
                      <Button variant="primary" size="sm" icon={<Check size={15} />} loading={busyId === m.id} onClick={() => void setAccess(m, true)}>
                        Approve
                      </Button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </section>

          {/* Team */}
          <section aria-labelledby="team-title" className="rounded-[20px] border border-line bg-surface shadow-card">
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h2 id="team-title" className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                  <Users size={16} className="text-muted" aria-hidden /> Team
                </h2>
                <p className="text-[13px] text-muted">Everyone who can sign in and label.</p>
              </div>
              {members && <Badge>{team.length}</Badge>}
            </header>
            {!members ? (
              <ListSkeleton />
            ) : (
              <ul className="divide-y divide-line">
                <AnimatePresence initial={false}>
                  {team.map((m) => (
                    <motion.li key={m.id} {...row} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                      <Person m={m} note={m.id === session?.userId ? 'you' : undefined} />
                      {m.role === 'admin' ? (
                        <Badge tone="accent" icon={<ShieldCheck size={12} />}>
                          Admin
                        </Badge>
                      ) : (
                        <Button variant="ghost" size="sm" icon={<UserMinus size={15} />} loading={busyId === m.id} onClick={() => setRemoving(m)}>
                          Remove access
                        </Button>
                      )}
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing?.name ?? ''}’s access?`}
        description="They won’t be able to sign in or label. Their finished samples stay as they are. You can approve them again later."
        confirmLabel="Remove access"
        danger
        onConfirm={() => removing && void setAccess(removing, false)}
      />
    </Page>
  )
}

function Person({ m, note }: { m: TeamMember; note?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sunken text-[12px] font-semibold text-ink-soft" aria-hidden>
        {m.name
          .split(/\s+/)
          .filter((p) => !/^dr\.?$/i.test(p))
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase())
          .join('')}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-ink">
          {m.name} {note && <span className="font-normal text-muted">· {note}</span>}
        </p>
        <p className="truncate text-[12.5px] text-muted">{m.email}</p>
      </div>
    </div>
  )
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-4 px-5 py-5 sm:px-6">
      {[0, 1].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-full" />
          <div className="flex-1">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="mt-2 h-3 w-56" />
          </div>
        </div>
      ))}
    </div>
  )
}
