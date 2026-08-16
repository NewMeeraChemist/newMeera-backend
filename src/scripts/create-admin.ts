import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), 'apps/api/.env') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.error('Error: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be defined in apps/api/.env');
  process.exit(1);
}

// Service role client bypasses RLS
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

export async function createAdminUser(
  email: string,
  password: string,
  role: 'super_admin' | 'manager' | 'support' = 'manager'
) {
  try {
    console.log(`Creating auth user for admin email: ${email}...`);

    // 1. Create auth user via admin API
    const { data: authUser, error: createAuthError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { role: 'admin' },
    });

    if (createAuthError) {
      throw createAuthError;
    }

    const userId = authUser.user.id;
    console.log(`Auth user created successfully with ID: ${userId}`);

    // 2. Insert into admin_users table
    const { data: adminRecord, error: adminError } = await supabaseAdmin
      .from('admin_users')
      .insert({
        id: userId,
        role: role,
        is_active: true,
      })
      .select()
      .single();

    if (adminError) {
      throw adminError;
    }

    console.log(`Admin user granted role '${role}' in admin_users table:`, adminRecord);
    return adminRecord;
  } catch (err: unknown) {
    console.error('Failed to create admin user:', err);
    throw err;
  }
}

// Auto-run if executed directly via CLI
const defaultEmail = process.argv[2] || 'admin@meerachemist.com';
const defaultPassword = process.argv[3] || 'AdminPass#2026';
const defaultRole = (process.argv[4] as any) || 'super_admin';

createAdminUser(defaultEmail, defaultPassword, defaultRole)
  .then(() => {
    console.log('✅ Admin creation complete.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Admin creation failed:', err.message);
    process.exit(1);
  });

