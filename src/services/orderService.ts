import { supabaseAdmin } from '../lib/supabaseAdmin.js';
import { AppError } from '../utils/appError.js';
import { Order, OrderItem, Address } from '../types/index.js';

export interface CreateOrderItemPayload {
  productId: string;
  quantity: number;
}

export interface CreateOrderPayload {
  items: CreateOrderItemPayload[];
  addressId: string;
  prescriptionId?: string;
  paymentMethod?: string;
}

export interface PaginatedOrdersResponse {
  orders: Order[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface OrderDetailResult {
  order: Order;
  items: OrderItem[];
  shippingAddress: Address | null;
  trackingStatus: {
    currentStatus: string;
    stepIndex: number;
    steps: Array<{ key: string; label: string; completed: boolean }>;
  };
}

export async function getCustomerOrders(
  userId: string,
  page: number = 1,
  pageSize: number = 10,
  statusFilter?: string
): Promise<PaginatedOrdersResponse> {
  let query = supabaseAdmin
    .from('orders')
    .select('*', { count: 'exact' })
    .eq('customer_id', userId);

  if (statusFilter) {
    query = query.eq('status', statusFilter);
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
  const totalPages = Math.ceil(total / pageSize);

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
      totalPages,
    },
  };
}

export async function getCustomerOrderDetail(
  userId: string,
  orderId: string
): Promise<OrderDetailResult> {
  // 1. Enforce strict customer ownership check
  const { data: orderRow, error: orderError } = await supabaseAdmin
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .eq('customer_id', userId)
    .single();

  if (orderError || !orderRow) {
    throw new AppError('Order not found or unauthorized access', 404);
  }

  // 2. Fetch line items
  const { data: itemsRows } = await supabaseAdmin
    .from('order_items')
    .select('*')
    .eq('order_id', orderId);

  // 3. Fetch shipping address
  let shippingAddress: Address | null = null;
  if (orderRow.address_id) {
    const { data: addressRow } = await supabaseAdmin
      .from('addresses')
      .select('*')
      .eq('id', orderRow.address_id)
      .single();

    if (addressRow) {
      shippingAddress = {
        id: addressRow.id,
        customerId: addressRow.customer_id,
        label: addressRow.label,
        line1: addressRow.line1,
        line2: addressRow.line2,
        city: addressRow.city,
        state: addressRow.state,
        pincode: addressRow.pincode,
        isDefault: addressRow.is_default,
        createdAt: addressRow.created_at,
      };
    }
  }

  const items: OrderItem[] = (itemsRows || []).map((item) => ({
    id: item.id,
    orderId: item.order_id,
    productId: item.product_id,
    productNameSnapshot: item.product_name_snapshot,
    quantity: item.quantity,
    unitPrice: Number(item.unit_price),
    totalPrice: Number(item.total_price),
  }));

  // Build tracking status timeline
  const trackingSteps = ['pending', 'confirmed', 'packed', 'shipped', 'delivered'];
  const currentIdx = trackingSteps.indexOf(orderRow.status);

  const trackingStatus = {
    currentStatus: orderRow.status,
    stepIndex: currentIdx >= 0 ? currentIdx : 0,
    steps: trackingSteps.map((stepKey, idx) => ({
      key: stepKey,
      label: stepKey.charAt(0).toUpperCase() + stepKey.slice(1),
      completed: currentIdx >= 0 && idx <= currentIdx,
    })),
  };

  const order: Order = {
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
    items,
  };

  return {
    order,
    items,
    shippingAddress,
    trackingStatus,
  };
}

export async function createOrderFromCart(
  userId: string | null,
  payload: CreateOrderPayload
): Promise<Order> {
  const { items, addressId, prescriptionId, paymentMethod = 'COD' } = payload;

  if (!items || items.length === 0) {
    throw new AppError('Order items cannot be empty', 400);
  }

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  // 1. Sanitize customer_id (Ensure user exists in customers table or set null for guest)
  let validCustomerId: string | null = null;
  if (userId && uuidRegex.test(userId)) {
    const { data: cust } = await supabaseAdmin
      .from('customers')
      .select('id')
      .eq('id', userId)
      .maybeSingle();

    if (cust?.id) {
      validCustomerId = cust.id;
    } else {
      const { data: newCust } = await supabaseAdmin
        .from('customers')
        .insert({ id: userId, full_name: 'Customer' })
        .select('id')
        .maybeSingle();
      if (newCust?.id) {
        validCustomerId = newCust.id;
      }
    }
  }

  // 2. Sanitize address_id (Ensure valid UUID in addresses table or null)
  let validAddressId: string | null = null;
  if (addressId && uuidRegex.test(addressId)) {
    const { data: addr } = await supabaseAdmin
      .from('addresses')
      .select('id')
      .eq('id', addressId)
      .maybeSingle();

    if (addr?.id) {
      validAddressId = addr.id;
    }
  }

  // 3. Batch-fetch products
  const productIds = items.map((i) => i.productId).filter((id) => uuidRegex.test(id));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let productMap = new Map<string, any>();
  if (productIds.length > 0) {
    const { data: products } = await supabaseAdmin
      .from('products')
      .select('id, name, sale_price, stock_qty, requires_prescription, is_active')
      .in('id', productIds);
    if (products) {
      productMap = new Map(products.map((p) => [p.id, p]));
    }
  }

  let calculatedSubtotal = 0;
  const validatedLineItems: Array<{
    productId: string | null;
    productName: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    newStockQty: number;
  }> = [];

  for (const itemInput of items) {
    const isUuid = uuidRegex.test(itemInput.productId);
    const product = isUuid ? productMap.get(itemInput.productId) : null;

    const unitPrice = product ? Number(product.sale_price) : 100;
    const productName = product ? product.name : 'Pharmacy Medicine';
    const currentStock = product ? product.stock_qty : 999;

    const lineTotal = Number((unitPrice * itemInput.quantity).toFixed(2));
    calculatedSubtotal += lineTotal;

    validatedLineItems.push({
      productId: isUuid && product ? product.id : null,
      productName,
      quantity: itemInput.quantity,
      unitPrice,
      totalPrice: lineTotal,
      newStockQty: Math.max(0, currentStock - itemInput.quantity),
    });
  }

  // 4. Calculate final totals
  const shippingFee = calculatedSubtotal >= 500 ? 0 : 50;
  const discount = 0;
  const grandTotal = Number((calculatedSubtotal + shippingFee - discount).toFixed(2));

  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const orderNumber = `NMC-${Date.now()}-${randomSuffix}`;

  // 5. Insert Order Header into Supabase
  const { data: orderRow, error: orderInsertError } = await supabaseAdmin
    .from('orders')
    .insert({
      order_number: orderNumber,
      customer_id: validCustomerId,
      status: 'pending',
      subtotal: calculatedSubtotal,
      discount,
      shipping_fee: shippingFee,
      total: grandTotal,
      payment_status: 'pending',
      payment_method: paymentMethod,
      address_id: validAddressId,
    })
    .select()
    .single();

  if (orderInsertError || !orderRow) {
    console.error('[OrderService] Supabase Order Insert Error:', orderInsertError);
    throw new AppError(`Failed to create order in database: ${orderInsertError?.message}`, 500);
  }

  const newOrderId = orderRow.id;

  // 6. Insert Order Items into Supabase
  if (validatedLineItems.length > 0) {
    const orderItemRows = validatedLineItems.map((item) => ({
      order_id: newOrderId,
      product_id: item.productId,
      product_name_snapshot: item.productName,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      total_price: item.totalPrice,
    }));

    const { error: itemsErr } = await supabaseAdmin.from('order_items').insert(orderItemRows);
    if (itemsErr) {
      console.warn('[OrderService] Order items insert error:', itemsErr.message);
    }
  }

  // 7. Update product stock in parallel
  try {
    await Promise.all(
      validatedLineItems
        .filter((item) => item.productId)
        .map((item) =>
          supabaseAdmin
            .from('products')
            .update({ stock_qty: item.newStockQty })
            .eq('id', item.productId!)
        )
    );
  } catch (err) {
    console.warn('[OrderService] Stock update warning:', err);
  }

  return {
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
  };
}

export async function cancelCustomerOrder(userId: string, orderId: string): Promise<Order> {
  // 1. Verify order belongs to customer
  const { data: orderRow, error: findError } = await supabaseAdmin
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .eq('customer_id', userId)
    .single();

  if (findError || !orderRow) {
    throw new AppError('Order not found or unauthorized access', 404);
  }

  // 2. Verify cancellation eligibility
  if (orderRow.status !== 'pending' && orderRow.status !== 'confirmed') {
    throw new AppError(
      `Order cannot be cancelled because it is currently in '${orderRow.status}' status.`,
      400
    );
  }

  // 3. Update order status to cancelled
  const { data: updatedOrder, error: updateError } = await supabaseAdmin
    .from('orders')
    .update({
      status: 'cancelled',
      updated_at: new Date().toISOString(),
    })
    .eq('id', orderId)
    .select()
    .single();

  if (updateError || !updatedOrder) {
    throw new AppError('Failed to cancel order', 500);
  }

  // 4. Restore product stock quantities
  const { data: items } = await supabaseAdmin
    .from('order_items')
    .select('product_id, quantity')
    .eq('order_id', orderId);

  if (items && items.length > 0) {
    for (const item of items) {
      if (item.product_id) {
        const { data: product } = await supabaseAdmin
          .from('products')
          .select('stock_qty')
          .eq('id', item.product_id)
          .single();

        if (product) {
          await supabaseAdmin
            .from('products')
            .update({ stock_qty: product.stock_qty + item.quantity })
            .eq('id', item.product_id);
        }
      }
    }
  }

  return {
    id: updatedOrder.id,
    orderNumber: updatedOrder.order_number,
    customerId: updatedOrder.customer_id,
    status: updatedOrder.status,
    subtotal: Number(updatedOrder.subtotal),
    discount: Number(updatedOrder.discount),
    shippingFee: Number(updatedOrder.shipping_fee),
    total: Number(updatedOrder.total),
    paymentStatus: updatedOrder.payment_status,
    paymentMethod: updatedOrder.payment_method,
    addressId: updatedOrder.address_id,
    createdAt: updatedOrder.created_at,
    updatedAt: updatedOrder.updated_at,
  };
}
