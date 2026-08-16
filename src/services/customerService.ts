import { supabaseAdmin } from '../lib/supabaseAdmin.js';
import { AppError } from '../utils/appError.js';
import { Address, Prescription } from '../types/index.js';

export interface CustomerProfileData {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  createdAt: string;
}

export async function getCustomerProfile(
  userId: string,
  email: string
): Promise<CustomerProfileData> {
  const { data: initialCustomer, error } = await supabaseAdmin
    .from('customers')
    .select('*')
    .eq('id', userId)
    .single();

  let customer = initialCustomer;

  if (error || !customer) {
    // Auto-provision customer profile if trigger was bypassed
    const { data: newCustomer, error: insertError } = await supabaseAdmin
      .from('customers')
      .insert({
        id: userId,
        full_name: email.split('@')[0],
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (insertError || !newCustomer) {
      throw new AppError('Failed to retrieve or create customer profile', 500);
    }
    customer = newCustomer;
  }

  return {
    id: customer.id,
    email: email,
    fullName: customer.full_name,
    phone: customer.phone,
    createdAt: customer.created_at,
  };
}

export async function updateCustomerProfile(
  userId: string,
  updates: { fullName?: string; phone?: string }
): Promise<CustomerProfileData> {
  const updatePayload: Record<string, unknown> = {};
  if (updates.fullName !== undefined) updatePayload.full_name = updates.fullName;
  if (updates.phone !== undefined) updatePayload.phone = updates.phone;

  const { data: updatedCustomer, error } = await supabaseAdmin
    .from('customers')
    .update(updatePayload)
    .eq('id', userId)
    .select()
    .single();

  if (error || !updatedCustomer) {
    throw new AppError('Failed to update customer profile', 500);
  }

  return {
    id: updatedCustomer.id,
    email: '',
    fullName: updatedCustomer.full_name,
    phone: updatedCustomer.phone,
    createdAt: updatedCustomer.created_at,
  };
}

export async function getCustomerAddresses(userId: string): Promise<Address[]> {
  const { data, error } = await supabaseAdmin
    .from('addresses')
    .select('*')
    .eq('customer_id', userId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new AppError(`Failed to fetch addresses: ${error.message}`, 500);
  }

  return (data || []).map((row) => ({
    id: row.id,
    customerId: row.customer_id,
    label: row.label,
    line1: row.line1,
    line2: row.line2,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    isDefault: row.is_default,
    createdAt: row.created_at,
  }));
}

export async function createCustomerAddress(
  userId: string,
  payload: {
    label?: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
    isDefault?: boolean;
  }
): Promise<Address> {
  // If set as default, reset previous default addresses for this customer
  if (payload.isDefault) {
    await supabaseAdmin.from('addresses').update({ is_default: false }).eq('customer_id', userId);
  }

  const { data, error } = await supabaseAdmin
    .from('addresses')
    .insert({
      customer_id: userId,
      label: payload.label || 'Home',
      line1: payload.line1,
      line2: payload.line2 || null,
      city: payload.city,
      state: payload.state,
      pincode: payload.pincode,
      is_default: payload.isDefault || false,
    })
    .select()
    .single();

  if (error || !data) {
    throw new AppError(`Failed to create address: ${error?.message}`, 500);
  }

  return {
    id: data.id,
    customerId: data.customer_id,
    label: data.label,
    line1: data.line1,
    line2: data.line2,
    city: data.city,
    state: data.state,
    pincode: data.pincode,
    isDefault: data.is_default,
    createdAt: data.created_at,
  };
}

export async function updateCustomerAddress(
  userId: string,
  addressId: string,
  payload: Partial<{
    label: string;
    line1: string;
    line2: string;
    city: string;
    state: string;
    pincode: string;
    isDefault: boolean;
  }>
): Promise<Address> {
  // Enforce customer ownership check
  const { data: existingAddress } = await supabaseAdmin
    .from('addresses')
    .select('id')
    .eq('id', addressId)
    .eq('customer_id', userId)
    .single();

  if (!existingAddress) {
    throw new AppError('Address not found or unauthorized', 404);
  }

  if (payload.isDefault) {
    await supabaseAdmin.from('addresses').update({ is_default: false }).eq('customer_id', userId);
  }

  const updateFields: Record<string, unknown> = {};
  if (payload.label !== undefined) updateFields.label = payload.label;
  if (payload.line1 !== undefined) updateFields.line1 = payload.line1;
  if (payload.line2 !== undefined) updateFields.line2 = payload.line2;
  if (payload.city !== undefined) updateFields.city = payload.city;
  if (payload.state !== undefined) updateFields.state = payload.state;
  if (payload.pincode !== undefined) updateFields.pincode = payload.pincode;
  if (payload.isDefault !== undefined) updateFields.is_default = payload.isDefault;

  const { data, error } = await supabaseAdmin
    .from('addresses')
    .update(updateFields)
    .eq('id', addressId)
    .eq('customer_id', userId)
    .select()
    .single();

  if (error || !data) {
    throw new AppError('Failed to update address', 500);
  }

  return {
    id: data.id,
    customerId: data.customer_id,
    label: data.label,
    line1: data.line1,
    line2: data.line2,
    city: data.city,
    state: data.state,
    pincode: data.pincode,
    isDefault: data.is_default,
    createdAt: data.created_at,
  };
}

export async function deleteCustomerAddress(userId: string, addressId: string): Promise<void> {
  // Enforce customer ownership check
  const { data: existing } = await supabaseAdmin
    .from('addresses')
    .select('id')
    .eq('id', addressId)
    .eq('customer_id', userId)
    .single();

  if (!existing) {
    throw new AppError('Address not found or unauthorized', 404);
  }

  const { error } = await supabaseAdmin
    .from('addresses')
    .delete()
    .eq('id', addressId)
    .eq('customer_id', userId);

  if (error) {
    throw new AppError('Failed to delete address', 500);
  }
}

export async function createPrescriptionUploadUrl(
  userId: string,
  fileName: string,
  orderId?: string
): Promise<{ prescription: Prescription; signedUploadUrl: string; path: string }> {
  const timestamp = Date.now();
  const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
  const filePath = `${userId}/${timestamp}-${sanitizedFileName}`;

  // 1. Create prescription record in DB
  const { data: prescriptionRow, error: dbError } = await supabaseAdmin
    .from('prescriptions')
    .insert({
      customer_id: userId,
      order_id: orderId || null,
      file_url: filePath,
      status: 'pending_review',
    })
    .select()
    .single();

  if (dbError || !prescriptionRow) {
    throw new AppError(`Failed to record prescription: ${dbError?.message}`, 500);
  }

  // 2. Generate Supabase Storage signed upload URL
  const { data: uploadData, error: storageError } = await supabaseAdmin.storage
    .from('prescriptions')
    .createSignedUploadUrl(filePath);

  if (storageError || !uploadData?.signedUrl) {
    throw new AppError(`Failed to generate signed upload URL: ${storageError?.message}`, 500);
  }

  const prescription: Prescription = {
    id: prescriptionRow.id,
    customerId: prescriptionRow.customer_id,
    orderId: prescriptionRow.order_id,
    fileUrl: prescriptionRow.file_url,
    status: prescriptionRow.status,
    reviewedBy: prescriptionRow.reviewed_by,
    reviewedAt: prescriptionRow.reviewed_at,
    createdAt: prescriptionRow.created_at,
  };

  return {
    prescription,
    signedUploadUrl: uploadData.signedUrl,
    path: filePath,
  };
}
