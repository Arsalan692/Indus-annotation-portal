/** Names shown in the portal. Indus and GU Tech agreed their names may be used (8 Dec 2026). */
export const APP = {
  name: 'ANA Annotation Portal',
  shortName: 'ANA Annotation',
  hospital: 'Indus Hospital & Health Network',
  partner: 'GU Tech',
  university: 'FAST-NUCES Karachi',
  dataset: 'AIDA HEp-2 (public dataset)',
} as const

/** Local test mode: no accounts, answers kept only in this browser. Off once Supabase is configured. */
export const LOCAL_MODE = !import.meta.env.VITE_SUPABASE_URL
