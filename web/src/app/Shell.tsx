import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { glide } from '../lib/motion'
import * as Menu from '@radix-ui/react-dropdown-menu'
import * as Sheet from '@radix-ui/react-dialog'
import { ChevronDown, FlaskConical, Home, LogOut, Menu as MenuIcon, PenLine, Shield, X } from 'lucide-react'
import { APP, LOCAL_MODE } from '../config/app'
import { BrandMark } from '../components/brand/BrandMark'
import { cn } from '../lib/cn'
import { useSession } from './session'

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true, admin: false },
  { to: '/annotate', label: 'Annotate', icon: PenLine, end: false, admin: false },
  { to: '/admin', label: 'Admin', icon: Shield, end: false, admin: true },
]

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter((p) => !/^dr\.?$/i.test(p))
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

function roleLabel(role: 'annotator' | 'admin') {
  return (role === 'admin' ? 'Admin' : 'Annotator') + (LOCAL_MODE ? ' · test mode' : '')
}

export function Shell() {
  const { session, signOut } = useSession()
  const location = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const items = NAV.filter((n) => !n.admin || session?.role === 'admin')
  // The annotation screen fills the window (no page scroll); other pages scroll normally.
  const fullBleed = location.pathname.startsWith('/annotate')

  // On every page change: move focus to the page (screen readers announce it) and start at the top.
  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }, [location.pathname])

  if (!session) return null

  return (
    <div className={cn('flex min-h-full flex-col', fullBleed && 'h-full')}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur-md">
        <div className="mx-auto flex h-[var(--header-h)] max-w-[1600px] items-center gap-3 px-4 sm:px-6">
          <NavLink to="/" className="flex min-h-10 min-w-0 items-center gap-2.5" aria-label={`${APP.name}, home`}>
            <BrandMark size={30} />
            <span className="min-w-0 leading-tight">
              <span className="block whitespace-nowrap font-display text-[19px] tracking-[-.01em] text-ink">{APP.shortName}</span>
              <span className="hidden truncate text-[10px] font-medium uppercase tracking-[.14em] text-muted lg:block">
                {APP.hospital} · {APP.partner}
              </span>
            </span>
          </NavLink>

          <nav aria-label="Main" className="ml-4 hidden items-center gap-1 md:flex">
            {items.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'relative flex h-9 items-center gap-2 rounded-md px-3 text-[13.5px] font-medium transition-colors duration-150',
                    isActive ? 'text-accent-strong' : 'text-ink-soft hover:bg-sunken hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={16} aria-hidden />
                    {label}
                    {isActive && (
                      <motion.span
                        layoutId="nav-underline"
                        transition={glide}
                        className="absolute inset-x-3 -bottom-[calc((var(--header-h)-36px)/2+1px)] h-[2px] rounded-full bg-accent"
                        aria-hidden
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {LOCAL_MODE && (
              <span
                title="Test mode: answers are kept only in this browser"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-warn-line bg-warn-soft px-2 py-1 text-[11.5px] font-medium text-warn lg:px-2.5"
              >
                <FlaskConical size={13} aria-hidden />
                <span className="sr-only lg:not-sr-only">Test mode</span>
              </span>
            )}

            <Menu.Root>
              <Menu.Trigger asChild>
                <button
                  aria-label={`Account: ${session.name}`}
                  className="hidden h-10 items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-2 text-left transition-colors hover:border-line-strong md:flex lg:pr-2.5"
                >
                  <span className="flex size-8 items-center justify-center rounded-full bg-ink text-[12px] font-semibold text-white" aria-hidden>
                    {initials(session.name)}
                  </span>
                  <span className="hidden max-w-40 truncate text-[13px] font-medium text-ink lg:block">{session.name}</span>
                  <ChevronDown size={15} className="text-muted" aria-hidden />
                </button>
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Content
                  align="end"
                  sideOffset={8}
                  className="menu-enter z-50 min-w-56 rounded-[var(--radius-card)] border border-line bg-surface p-1.5 shadow-pop"
                >
                  <div className="px-3 py-2">
                    <p className="text-sm font-medium text-ink">{session.name}</p>
                    <p className="text-xs text-muted">{roleLabel(session.role)}</p>
                  </div>
                  <Menu.Separator className="my-1 h-px bg-line" />
                  <Menu.Item
                    onSelect={() => void signOut()}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-ink-soft outline-none data-[highlighted]:bg-sunken data-[highlighted]:text-ink"
                  >
                    <LogOut size={16} aria-hidden /> Sign out
                  </Menu.Item>
                </Menu.Content>
              </Menu.Portal>
            </Menu.Root>

            <Sheet.Root open={sheetOpen} onOpenChange={setSheetOpen}>
              <Sheet.Trigger asChild>
                <button className="flex size-10 items-center justify-center rounded-md text-ink-soft hover:bg-sunken md:hidden" aria-label="Open menu">
                  <MenuIcon size={20} />
                </button>
              </Sheet.Trigger>
              <Sheet.Portal>
                <Sheet.Overlay className="overlay-enter fixed inset-0 z-50 bg-ink/35" />
                <Sheet.Content className="sheet-enter fixed inset-y-0 right-0 z-50 flex w-[min(86vw,320px)] flex-col overflow-y-auto border-l border-line bg-canvas p-4 shadow-pop focus:outline-none">
                  <div className="flex items-center justify-between">
                    <Sheet.Title className="font-display text-xl text-ink">Menu</Sheet.Title>
                    <Sheet.Description className="sr-only">Pages and account</Sheet.Description>
                    <Sheet.Close asChild>
                      <button className="flex size-10 items-center justify-center rounded-md text-muted hover:bg-sunken" aria-label="Close menu">
                        <X size={20} />
                      </button>
                    </Sheet.Close>
                  </div>
                  <nav aria-label="Main" className="mt-4 flex flex-col gap-1">
                    {items.map(({ to, label, icon: Icon, end }) => (
                      <NavLink
                        key={to}
                        to={to}
                        end={end}
                        onClick={() => setSheetOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'flex h-12 items-center gap-3 rounded-[var(--radius-control)] px-3 text-[15px] font-medium',
                            isActive ? 'bg-accent-soft text-accent-strong' : 'text-ink-soft hover:bg-sunken',
                          )
                        }
                      >
                        <Icon size={18} aria-hidden /> {label}
                      </NavLink>
                    ))}
                  </nav>
                  <div className="mt-auto border-t border-line pt-4">
                    <p className="text-sm font-medium text-ink">{session.name}</p>
                    <p className="text-xs text-muted">{roleLabel(session.role)}</p>
                    <button
                      onClick={() => void signOut()}
                      className="mt-3 flex h-11 w-full items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-3 text-sm text-ink-soft hover:border-line-strong"
                    >
                      <LogOut size={16} aria-hidden /> Sign out
                    </button>
                    <p className="mt-4 text-[11px] leading-relaxed text-muted">
                      {APP.hospital} · {APP.partner}
                    </p>
                  </div>
                </Sheet.Content>
              </Sheet.Portal>
            </Sheet.Root>
          </div>
        </div>
      </header>

      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        className={cn('flex-1 outline-none', fullBleed && 'min-h-0')}
      >
        <div key={location.pathname} className={cn('page-enter', fullBleed && 'h-full')}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
