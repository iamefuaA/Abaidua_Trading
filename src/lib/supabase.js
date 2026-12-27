import { createClient } from '@supabase/supabase-js'

// Same project and publishable (public) key as the original site.
const SUPABASE_URL = 'https://csflctsbvdbalbplmpht.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_LDRimFqPGwPz6uKr2Wqcsw_eTGh0I5j'

export const cloud = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
