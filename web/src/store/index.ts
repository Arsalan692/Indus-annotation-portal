import { createLocalAuth } from './localAuth'
import { createLocalAnnotationStore } from './annotations'

// Test mode stores. Phase 5 replaces both with Supabase when VITE_SUPABASE_URL is set.
export const auth = createLocalAuth()
export const annotationStore = createLocalAnnotationStore()
