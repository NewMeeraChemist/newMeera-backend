import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

/**
 * Generate a short-lived signed URL for a private prescription file
 * @param filePath Path of the file in prescriptions bucket (e.g. "customer-uuid/prescription-123.jpg")
 * @param expiresInSeconds Duration for which signed URL remains valid (default 3600 seconds / 1 hour)
 */
export async function getPrescriptionSignedUrl(
  filePath: string,
  expiresInSeconds: number = 3600
): Promise<string> {
  const { data, error } = await supabaseAdmin.storage
    .from('prescriptions')
    .createSignedUrl(filePath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new Error(`Failed to generate signed URL for prescription: ${error?.message}`);
  }

  return data.signedUrl;
}
