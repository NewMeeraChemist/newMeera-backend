import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.warn(
    '[Supabase Admin Warning] SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing. Server side DB calls may fail.'
  );
}

/**
 * Server-only Supabase client wrapper using Service Role Key.
 * NEVER expose this client or SUPABASE_SERVICE_ROLE_KEY to the frontend client.
 */
export const supabaseAdmin = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseServiceRoleKey || 'placeholder_service_role_key',
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);
