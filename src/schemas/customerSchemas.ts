import { z } from 'zod';

// Profile Schemas
export const updateProfileSchema = z.object({
  body: z.object({
    fullName: z.string().min(2, 'Full name must be at least 2 characters').optional(),
    phone: z.string().min(5, 'Phone number is invalid').optional(),
  }),
});

// Address Schemas
export const createAddressSchema = z.object({
  body: z.object({
    label: z.string().optional().default('Home'),
    line1: z.string().min(3, 'Address line 1 is required'),
    line2: z.string().optional(),
    city: z.string().min(2, 'City is required'),
    state: z.string().min(2, 'State is required'),
    pincode: z.string().min(3, 'Pincode is required'),
    isDefault: z.boolean().optional().default(false),
  }),
});

export const updateAddressSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid address ID'),
  }),
  body: z.object({
    label: z.string().optional(),
    line1: z.string().min(3).optional(),
    line2: z.string().optional(),
    city: z.string().min(2).optional(),
    state: z.string().min(2).optional(),
    pincode: z.string().min(3).optional(),
    isDefault: z.boolean().optional(),
  }),
});

export const addressIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid address ID'),
  }),
});

// Prescription Schema
export const createPrescriptionSchema = z.object({
  body: z.object({
    fileName: z.string().min(1, 'File name is required'),
    orderId: z.string().uuid('Invalid order ID').optional(),
  }),
});

// Order Schemas
export const orderItemInputSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  quantity: z.number().int().positive('Quantity must be greater than 0'),
});

export const createOrderSchema = z.object({
  body: z.object({
    items: z.array(orderItemInputSchema).min(1, 'Cart cannot be empty'),
    addressId: z.string().min(1, 'Shipping address ID is required'),
    prescriptionId: z.string().optional(),
    paymentMethod: z.string().optional().default('COD'),
  }),
});

export const orderIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid order ID'),
  }),
});

export const getOrdersQuerySchema = z.object({
  query: z.object({
    page: z
      .string()
      .optional()
      .default('1')
      .transform((val) => Math.max(1, parseInt(val, 10) || 1)),
    pageSize: z
      .string()
      .optional()
      .default('10')
      .transform((val) => Math.min(50, Math.max(1, parseInt(val, 10) || 10))),
    status: z.string().optional(),
  }),
});
