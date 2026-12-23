import { createClient } from '@supabase/supabase-js'

// Tolerant of quotes, spaces, a trailing slash, and the newer "publishable key" variable name
const clean = v => String(v || '').trim().replace(/^["']|["']$/g, '').trim()
const url = clean(import.meta.env.VITE_SUPABASE_URL).replace(/\/+$/, '')
const key = clean(import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)

export const problem = !url ? 'VITE_SUPABASE_URL belum diisi.'
  : !key ? 'VITE_SUPABASE_ANON_KEY belum diisi.'
  : !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) ? 'VITE_SUPABASE_URL tidak valid. Contoh: https://abcdefgh.supabase.co'
  : ''

export const supabase = problem ? null : createClient(url, key)
