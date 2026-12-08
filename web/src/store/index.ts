import { LOCAL_MODE } from '../config/app'
import { createLocalAuth } from './localAuth'
import { createLocalAnnotationStore, type AnnotationStore } from './annotations'
import { createSupabaseAuth } from './supabaseAuth'
import { createSupabaseAnnotationStore } from './supabaseAnnotations'
import { createSupabaseTeam } from './supabaseTeam'
import { supabase } from './supabaseClient'
import type { AuthStore, TeamStore } from './types'

// Test mode (no Supabase settings): everything stays in this browser.
// With VITE_SUPABASE_URL set: real accounts and the shared database.
export const auth: AuthStore = LOCAL_MODE ? createLocalAuth() : createSupabaseAuth(supabase())
export const annotationStore: AnnotationStore = LOCAL_MODE ? createLocalAnnotationStore() : createSupabaseAnnotationStore(supabase())
/** Approvals and the team list need the shared database; null in test mode. */
export const teamStore: TeamStore | null = LOCAL_MODE ? null : createSupabaseTeam(supabase())
