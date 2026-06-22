import { createClient } from '@supabase/supabase-js'
import { useRuntimeConfig } from '#imports'

export function useSupabase() {
  const config = useRuntimeConfig()
  const supabaseUrl = config.supabaseUrl
  const supabaseKey = config.supabaseServiceRoleKey || config.supabaseAnonKey

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Supabase credentials not configured')
  }

  return createClient(supabaseUrl, supabaseKey)
}