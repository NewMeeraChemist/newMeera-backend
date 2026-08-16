/* eslint-disable @typescript-eslint/no-namespace */
import { User } from '@supabase/supabase-js';

declare global {
  namespace Express {
    interface Request {
      user?: User;
      adminRole?: 'super_admin' | 'manager' | 'support';
    }
  }
}
