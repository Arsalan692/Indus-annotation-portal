import type { SupabaseClient } from '@supabase/supabase-js'
import type { Role, TeamMember, TeamStore } from './types'

interface UserRow {
  id: string
  display_name: string
  email: string
  role: Role
  active: boolean
  created_at: string
}

/** Team list and approvals through admin-only database functions (they refuse non-admins). */
export function createSupabaseTeam(client: SupabaseClient): TeamStore {
  return {
    async list() {
      const { data, error } = await client.rpc('admin_list_users')
      if (error) throw new Error(`The team list could not be loaded: ${error.message}`)
      return ((data ?? []) as UserRow[]).map(
        (r): TeamMember => ({ id: r.id, name: r.display_name, email: r.email, role: r.role, active: r.active, createdAt: r.created_at }),
      )
    },
    async setActive(id, active) {
      const { error } = await client.rpc('admin_set_active', { p_user: id, p_active: active })
      if (error) throw new Error(error.message)
    },
  }
}
