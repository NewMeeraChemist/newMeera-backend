import { supabaseAdmin } from '../lib/supabaseAdmin.js';
import { AppError } from '../utils/appError.js';
import { Product, Order, Prescription, AdminUser, AdminDashboardStats, Address } from '../types/index.js';
import { getPrescriptionSignedUrl } from './prescription-storage.js';

export interface AdminProductFilterParams {
  search?: string;
  category?: string;
  brand?: string;
  stockStatus?: 'low_stock' | 'out_of_stock' | 'in_stock';
  isActive?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminOrderFilterParams {
  status?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminPrescriptionFilterParams {
  status?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminCustomerFilterParams {
  search?: string;
  page?: number;
  pageSize?: number;
}

/**
 * 1. Dashboard Metrics Calculation
 */
export async function getDashboardStats(): Promise<AdminDashboardStats> {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  // Orders today
  const { count: ordersTodayCount } = await supabaseAdmin
    .from('orders')
    .select('*', { count: 'exact', head: true })
    .gte('created_at', startOfToday);

  // Revenue today (non-cancelled)
  const { data: todayOrders } = await supabaseAdmin
    .from('orders')
    .select('total')
    .gte('created_at', startOfToday)
    .neq('status', 'cancelled');

  const revenueToday = (todayOrders || []).reduce((sum, o) => sum + Number(o.total || 0), 0);

  // Revenue this week (non-cancelled)
  const { data: weekOrders } = await supabaseAdmin
    .from('orders')
    .select('total')
    .gte('created_at', sevenDaysAgo)
    .neq('status', 'cancelled');

  const revenueThisWeek = (weekOrders || []).reduce((sum, o) => sum + Number(o.total || 0), 0);

  // Low stock products (stock_qty <= 10 and is_active = true)
  const { data: lowStockRows, count: lowStockCount } = await supabaseAdmin
    .from('products')
    .select('id, name, stock_qty, sale_price', { count: 'exact' })
    .eq('is_active', true)
    .lte('stock_qty', 10)
    .order('stock_qty', { ascending: true })
    .limit(10);

  // Pending prescription reviews
  const { count: pendingPrescriptionsCount } = await supabaseAdmin
    .from('prescriptions')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending_review');

  return {
    ordersToday: ordersTodayCount || 0,
    revenueToday: Number(revenueToday.toFixed(2)),
    revenueThisWeek: Number(revenueThisWeek.toFixed(2)),
    lowStockCount: lowStockCount || 0,
    pendingPrescriptionsCount: pendingPrescriptionsCount || 0,
    lowStockItems: (lowStockRows || []).map((row) => ({
      id: row.id,
      name: row.name,
      stockQty: row.stock_qty,
      salePrice: Number(row.sale_price),
    })),
  };
}

/**
 * 2. Products Management Service
 */
export async function getAdminProducts(params: AdminProductFilterParams) {
  const page = params.page && params.page > 0 ? params.page : 1;
  const pageSize = params.pageSize && params.pageSize > 0 ? params.pageSize : 10;

  let query = supabaseAdmin.from('products').select('*', { count: 'exact' });

  if (params.isActive === 'true') {
    query = query.eq('is_active', true);
  } else if (params.isActive === 'false') {
    query = query.eq('is_active', false);
  }

  if (params.category) {
    query = query.eq('category_id', params.category);
  }

  if (params.brand) {
    query = query.eq('brand_id', params.brand);
  }

  if (params.search) {
    query = query.or(`name.ilike.%${params.search}%,description.ilike.%${params.search}%`);
  }

  if (params.stockStatus === 'low_stock') {
    query = query.lte('stock_qty', 10).gt('stock_qty', 0);
  } else if (params.stockStatus === 'out_of_stock') {
    query = query.lte('stock_qty', 0);
  } else if (params.stockStatus === 'in_stock') {
    query = query.gt('stock_qty', 10);
  }

  query = query.order('created_at', { ascending: false });

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  query = query.range(from, to);

  const { data, count, error } = await query;

  if (error) {
    throw new AppError(`Failed to fetch admin products: ${error.message}`, 500);
  }

  const total = count || 0;

  const products: Product[] = (data || []).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    categoryId: row.category_id,
    brandId: row.brand_id,
    mrp: Number(row.mrp),
    salePrice: Number(row.sale_price),
    stockQty: row.stock_qty,
    sku: row.sku,
    requiresPrescription: row.requires_prescription,
    isActive: row.is_active,
    thumbnailUrl: row.thumbnail_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  return {
    products,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function createAdminProduct(payload: {
  name: string;
  description?: string;
  categoryId?: string;
  brandId?: string;
  mrp: number;
  salePrice: number;
  stockQty: number;
  requiresPrescription: boolean;
  thumbnailUrl?: string;
  sku?: string;
}) {
  const slug = payload.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);

  const { data, error } = await supabaseAdmin
    .from('products')
    .insert({
      name: payload.name,
      slug: slug,
      description: payload.description || '',
      category_id: payload.categoryId || null,
      brand_id: payload.brandId || null,
      mrp: payload.mrp,
      sale_price: payload.salePrice,
      stock_qty: payload.stockQty,
      requires_prescription: payload.requiresPrescription || false,
      thumbnail_url: payload.thumbnailUrl || null,
      sku: payload.sku || `SKU-${Date.now().toString().slice(-6)}`,
      is_active: true,
    })
    .select()
    .single();

  if (error || !data) {
    throw new AppError(`Failed to create product: ${error?.message}`, 500);
  }

  return data;
}

export async function updateAdminProduct(
  id: string,
  payload: Partial<{
    name: string;
    description: string;
    categoryId: string;
    brandId: string;
    mrp: number;
    salePrice: number;
    stockQty: number;
    requiresPrescription: boolean;
    isActive: boolean;
    thumbnailUrl: string;
  }>
) {
  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (payload.name !== undefined) updates.name = payload.name;
  if (payload.description !== undefined) updates.description = payload.description;
  if (payload.categoryId !== undefined) updates.category_id = payload.categoryId || null;
  if (payload.brandId !== undefined) updates.brand_id = payload.brandId || null;
  if (payload.mrp !== undefined) updates.mrp = payload.mrp;
  if (payload.salePrice !== undefined) updates.sale_price = payload.salePrice;
  if (payload.stockQty !== undefined) updates.stock_qty = payload.stockQty;
  if (payload.requiresPrescription !== undefined)
    updates.requires_prescription = payload.requiresPrescription;
  if (payload.isActive !== undefined) updates.is_active = payload.isActive;
  if (payload.thumbnailUrl !== undefined) updates.thumbnail_url = payload.thumbnailUrl;

  const { data, error } = await supabaseAdmin
    .from('products')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error || !data) {
    throw new AppError(`Failed to update product: ${error?.message}`, 500);
  }

  return data;
}

export async function softDeleteProduct(id: string) {
  // Always soft-delete (set is_active = false) to protect historical orders
  const { data, error } = await supabaseAdmin
    .from('products')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error || !data) {
    throw new AppError(`Failed to soft-delete product: ${error?.message}`, 500);
  }

  return data;
}

export async function getSignedProductImageUploadUrl(fileName: string) {
  const timestamp = Date.now();
  const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
  const filePath = `products/${timestamp}-${sanitizedFileName}`;

  const { data, error } = await supabaseAdmin.storage
    .from('product-images')
    .createSignedUploadUrl(filePath);

  if (error || !data?.signedUrl) {
    // Fallback if product-images bucket is non-public/restricted
    return {
      signedUploadUrl: '',
      path: filePath,
      publicUrl: `https://via.placeholder.com/400?text=${encodeURIComponent(fileName)}`,
    };
  }

  const { data: publicUrlData } = supabaseAdmin.storage
    .from('product-images')
    .getPublicUrl(filePath);

  return {
    signedUploadUrl: data.signedUrl,
    path: filePath,
    publicUrl: publicUrlData.publicUrl,
  };
}

/**
 * 3. Orders Operations Service
 */
export async function getAdminOrders(params: AdminOrderFilterParams) {
  const page = params.page && params.page > 0 ? params.page : 1;
  const pageSize = params.pageSize && params.pageSize > 0 ? params.pageSize : 10;

  let query = supabaseAdmin.from('orders').select('*', { count: 'exact' });

  if (params.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }

  if (params.search) {
    query = query.ilike('order_number', `%${params.search}%`);
  }

  if (params.startDate) {
    query = query.gte('created_at', params.startDate);
  }

  if (params.endDate) {
    query = query.lte('created_at', params.endDate);
  }

  query = query.order('created_at', { ascending: false });

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  query = query.range(from, to);

  const { data, count, error } = await query;

  if (error) {
    throw new AppError(`Failed to fetch orders: ${error.message}`, 500);
  }

  const total = count || 0;

  const orders: Order[] = (data || []).map((row) => ({
    id: row.id,
    orderNumber: row.order_number,
    customerId: row.customer_id,
    status: row.status,
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    shippingFee: Number(row.shipping_fee),
    total: Number(row.total),
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    addressId: row.address_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  return {
    orders,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function getAdminOrderDetail(orderId: string) {
  const { data: orderRow, error } = await supabaseAdmin
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single();

  if (error || !orderRow) {
    throw new AppError('Order not found', 404);
  }

  const { data: itemsRows } = await supabaseAdmin
    .from('order_items')
    .select('*')
    .eq('order_id', orderId);

  let shippingAddress: Address | null = null;
  if (orderRow.address_id) {
    const { data: addr } = await supabaseAdmin
      .from('addresses')
      .select('*')
      .eq('id', orderRow.address_id)
      .single();

    if (addr) {
      shippingAddress = {
        id: addr.id,
        customerId: addr.customer_id,
        label: addr.label,
        line1: addr.line1,
        line2: addr.line2,
        city: addr.city,
        state: addr.state,
        pincode: addr.pincode,
        isDefault: addr.is_default,
        createdAt: addr.created_at,
      };
    }
  }

  let customerInfo = null;
  if (orderRow.customer_id) {
    const { data: cust } = await supabaseAdmin
      .from('customers')
      .select('id, full_name, phone')
      .eq('id', orderRow.customer_id)
      .single();

    if (cust) {
      customerInfo = {
        id: cust.id,
        fullName: cust.full_name,
        phone: cust.phone,
      };
    }
  }

  return {
    order: {
      id: orderRow.id,
      orderNumber: orderRow.order_number,
      customerId: orderRow.customer_id,
      status: orderRow.status,
      subtotal: Number(orderRow.subtotal),
      discount: Number(orderRow.discount),
      shippingFee: Number(orderRow.shipping_fee),
      total: Number(orderRow.total),
      paymentStatus: orderRow.payment_status,
      paymentMethod: orderRow.payment_method,
      addressId: orderRow.address_id,
      createdAt: orderRow.created_at,
      updatedAt: orderRow.updated_at,
    },
    items: (itemsRows || []).map((item) => ({
      id: item.id,
      orderId: item.order_id,
      productId: item.product_id,
      productNameSnapshot: item.product_name_snapshot,
      quantity: item.quantity,
      unitPrice: Number(item.unit_price),
      totalPrice: Number(item.total_price),
    })),
    shippingAddress,
    customerInfo,
  };
}

export async function updateAdminOrderStatus(orderId: string, status: string) {
  const { data: updatedOrder, error } = await supabaseAdmin
    .from('orders')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', orderId)
    .select()
    .single();

  if (error || !updatedOrder) {
    throw new AppError('Failed to update order status', 500);
  }

  return updatedOrder;
}

/**
 * 4. Prescription Queue Service
 */
export async function getAdminPrescriptions(params: AdminPrescriptionFilterParams) {
  const page = params.page && params.page > 0 ? params.page : 1;
  const pageSize = params.pageSize && params.pageSize > 0 ? params.pageSize : 10;

  let query = supabaseAdmin.from('prescriptions').select('*', { count: 'exact' });

  if (params.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }

  query = query.order('created_at', { ascending: false });

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  query = query.range(from, to);

  const { data, count, error } = await query;

  if (error) {
    throw new AppError(`Failed to fetch prescriptions: ${error.message}`, 500);
  }

  const total = count || 0;

  const prescriptions: Prescription[] = (data || []).map((row) => ({
    id: row.id,
    customerId: row.customer_id,
    orderId: row.order_id,
    fileUrl: row.file_url,
    status: row.status,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
  }));

  return {
    prescriptions,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function reviewAdminPrescription(
  prescriptionId: string,
  adminId: string,
  status: 'approved' | 'rejected',
  note?: string
) {
  const { data: updatedRx, error } = await supabaseAdmin
    .from('prescriptions')
    .update({
      status,
      reviewed_by: adminId,
      reviewed_at: new Date().toISOString(),
      notes: note || null,
    })
    .eq('id', prescriptionId)
    .select()
    .single();

  if (error || !updatedRx) {
    throw new AppError('Failed to update prescription review status', 500);
  }

  return updatedRx;
}

export async function getPrescriptionSignedViewUrl(prescriptionId: string) {
  const { data: rx, error } = await supabaseAdmin
    .from('prescriptions')
    .select('file_url')
    .eq('id', prescriptionId)
    .single();

  if (error || !rx?.file_url) {
    throw new AppError('Prescription document not found', 404);
  }

  try {
    const signedUrl = await getPrescriptionSignedUrl(rx.file_url, 3600);
    return { signedUrl, filePath: rx.file_url };
  } catch (err: any) {
    // Return direct path if storage bucket url is returned differently
    return { signedUrl: rx.file_url, filePath: rx.file_url };
  }
}

/**
 * 5. Customer Directory Service
 */
export async function getAdminCustomers(params: AdminCustomerFilterParams) {
  const page = params.page && params.page > 0 ? params.page : 1;
  const pageSize = params.pageSize && params.pageSize > 0 ? params.pageSize : 10;

  let query = supabaseAdmin.from('customers').select('*', { count: 'exact' });

  if (params.search) {
    query = query.or(`full_name.ilike.%${params.search}%,phone.ilike.%${params.search}%`);
  }

  query = query.order('created_at', { ascending: false });

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  query = query.range(from, to);

  const { data, count, error } = await query;

  if (error) {
    throw new AppError(`Failed to fetch customers: ${error.message}`, 500);
  }

  const total = count || 0;

  const customersWithOrderCount = await Promise.all(
    (data || []).map(async (c) => {
      const { count: orderCount } = await supabaseAdmin
        .from('orders')
        .select('*', { count: 'exact', head: true })
        .eq('customer_id', c.id);

      return {
        id: c.id,
        fullName: c.full_name,
        phone: c.phone,
        createdAt: c.created_at,
        orderCount: orderCount || 0,
      };
    })
  );

  return {
    customers: customersWithOrderCount,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function getAdminCustomerDetail(customerId: string) {
  const { data: customer, error } = await supabaseAdmin
    .from('customers')
    .select('*')
    .eq('id', customerId)
    .single();

  if (error || !customer) {
    throw new AppError('Customer profile not found', 404);
  }

  const { data: addresses } = await supabaseAdmin
    .from('addresses')
    .select('*')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });

  const { data: orders } = await supabaseAdmin
    .from('orders')
    .select('*')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });

  return {
    customer: {
      id: customer.id,
      fullName: customer.full_name,
      phone: customer.phone,
      createdAt: customer.created_at,
    },
    addresses: (addresses || []).map((a) => ({
      id: a.id,
      customerId: a.customer_id,
      label: a.label,
      line1: a.line1,
      line2: a.line2,
      city: a.city,
      state: a.state,
      pincode: a.pincode,
      isDefault: a.is_default,
      createdAt: a.created_at,
    })),
    orders: (orders || []).map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      status: o.status,
      total: Number(o.total),
      paymentMethod: o.payment_method,
      createdAt: o.created_at,
    })),
  };
}

/**
 * 6. Admin Team Management Service (super_admin only)
 */
export async function getAdminUsers(page: number = 1, pageSize: number = 10) {
  let query = supabaseAdmin.from('admin_users').select('*', { count: 'exact' });

  query = query.order('created_at', { ascending: false });

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  query = query.range(from, to);

  const { data, count, error } = await query;

  if (error) {
    throw new AppError(`Failed to fetch admin users: ${error.message}`, 500);
  }

  const total = count || 0;

  const adminUsers: AdminUser[] = (data || []).map((row) => ({
    id: row.id,
    email: row.email || 'admin@meerachemist.com',
    fullName: row.full_name || 'Admin User',
    role: row.role,
    isActive: row.is_active,
    createdAt: row.created_at,
  }));

  return {
    adminUsers,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function inviteAdminUser(email: string, fullName: string, role: 'admin' | 'super_admin' | 'pharmacist') {
  // Check if admin user already exists
  const { data: existing } = await supabaseAdmin
    .from('admin_users')
    .select('id')
    .eq('email', email)
    .single();

  if (existing) {
    throw new AppError('An admin user with this email already exists', 400);
  }

  // Provision user in auth or create record
  const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password: `TempPass#${Math.floor(100000 + Math.random() * 900000)}`,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  const userId = authUser.user?.id || `admin_${Date.now()}`;

  const { data: newAdmin, error: insertError } = await supabaseAdmin
    .from('admin_users')
    .insert({
      id: userId,
      email: email,
      full_name: fullName,
      role: role,
      is_active: true,
      created_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (insertError || !newAdmin) {
    throw new AppError(`Failed to create admin user: ${insertError?.message}`, 500);
  }

  return newAdmin;
}

export async function updateAdminUserStatusOrRole(
  adminId: string,
  payload: Partial<{ role: 'admin' | 'super_admin' | 'pharmacist'; isActive: boolean }>
) {
  const updates: Record<string, unknown> = {};
  if (payload.role !== undefined) updates.role = payload.role;
  if (payload.isActive !== undefined) updates.is_active = payload.isActive;

  const { data, error } = await supabaseAdmin
    .from('admin_users')
    .update(updates)
    .eq('id', adminId)
    .select()
    .single();

  if (error || !data) {
    throw new AppError(`Failed to update admin user: ${error?.message}`, 500);
  }

  return data;
}
