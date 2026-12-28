import { createClient } from '@supabase/supabase-js'

// Same project and publishable (public) key as the original site.
const SUPABASE_URL = 'https://csflctsbvdbalbplmpht.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_LDRimFqPGwPz6uKr2Wqcsw_eTGh0I5j'

// Read the email link before Supabase clears it from the address bar.
export const authLink = {
  recovery: location.hash.includes('type=recovery'),
  failed: location.hash.includes('error_code='),
}

export const cloud = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
